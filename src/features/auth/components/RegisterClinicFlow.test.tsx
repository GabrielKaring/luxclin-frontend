import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RegisterClinicFlow } from "./RegisterClinicFlow";
import { renderWithProviders } from "../../../../tests/support/render";

const REGISTER_CLINIC = "/api/proxy/api/v1/auth/register-clinic";
const GENERAL_FAILURE = "Não foi possível concluir o cadastro agora. Tente novamente em instantes.";

type Reply = () => Response | Promise<Response>;

function jsonResponse(status: number, body?: unknown, headers: Record<string, string> = {}): Response {
  const make = () =>
    ({
      status,
      ok: status >= 200 && status < 300,
      headers: new Headers({ "content-type": "application/json", ...headers }),
      json: async () => body,
      text: async () => JSON.stringify(body ?? ""),
      clone: make,
    }) as unknown as Response;
  return make();
}

interface RegisterCall {
  method: string;
  url: string;
  body: unknown;
}

const accepted: Reply = () => jsonResponse(202);
const throttled = (seconds: string): Reply => () =>
  jsonResponse(429, { code: "TOO_MANY_REQUESTS" }, { "Retry-After": seconds });

function heldReply() {
  let release: (response: Response) => void = () => {};
  const reply: Reply = () =>
    new Promise<Response>((resolve) => {
      release = resolve;
    });
  return { reply, release: (response: Response) => act(async () => release(response)) };
}

function serveRegisterClinic(...replies: Reply[]) {
  const calls: RegisterCall[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (method !== "POST" || url !== REGISTER_CLINIC) return jsonResponse(404, { code: "NOT_FOUND" });
    const served = calls.filter((call) => call.method === "POST" && call.url === REGISTER_CLINIC).length;
    return replies[Math.min(served, replies.length) - 1]();
  }) as typeof fetch;
  return calls;
}

function setupUser() {
  return userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
}

async function fillForm(
  user: ReturnType<typeof setupUser>,
  { clinicName = "Clínica Aurora", ownerName = "Ana Souza", email = "ana@clinica.com.br" } = {},
) {
  await user.click(screen.getByLabelText("Nome da clínica"));
  await user.paste(clinicName);
  await user.click(screen.getByLabelText("Seu nome"));
  await user.paste(ownerName);
  await user.click(screen.getByLabelText("E-mail profissional"));
  await user.paste(email);
  await user.click(screen.getByRole("checkbox", { name: /Li e aceito/ }));
}

async function submit(user: ReturnType<typeof setupUser>) {
  await user.click(screen.getByRole("button", { name: "Criar conta" }));
}

async function registerAndWaitForPanel(user: ReturnType<typeof setupUser>) {
  await fillForm(user);
  await submit(user);
  await screen.findByRole("heading", { name: "Confira seu e-mail" });
}

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("cadastro público da clínica", () => {
  it("envia só nome da clínica, nome do responsável, e-mail e aceite, aparados, travando o envio enquanto aguarda, e pede para conferir o e-mail sem dizer que a conta foi criada", async () => {
    const held = heldReply();
    const calls = serveRegisterClinic(held.reply);
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    await fillForm(user, {
      clinicName: "  Clínica Aurora  ",
      ownerName: " Ana Souza ",
      email: " ana@clinica.com.br ",
    });
    await submit(user);

    expect(await screen.findByRole("button", { name: "Criando conta..." })).toBeDisabled();
    await held.release(jsonResponse(202));

    expect(await screen.findByRole("heading", { name: "Confira seu e-mail" })).toBeInTheDocument();
    expect(calls).toEqual([
      {
        method: "POST",
        url: REGISTER_CLINIC,
        body: {
          clinic_name: "Clínica Aurora",
          owner_name: "Ana Souza",
          email: "ana@clinica.com.br",
          terms_accepted: true,
        },
      },
    ]);
    expect(screen.getByText("Quase lá")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Enviamos um link para ana@clinica.com.br");
    expect(screen.queryByText(/conta criada/i)).not.toBeInTheDocument();
  });

  it("mostra em cada campo a mensagem do backend exatamente como veio, em lista ou em texto", async () => {
    serveRegisterClinic(() =>
      jsonResponse(422, {
        code: "VALIDATION_ERROR",
        message: "Dados inválidos.",
        details: {
          email: ["Este e-mail já está vinculado a uma conta.", "segunda mensagem"],
          clinic_name: "Nome de clínica reservado.",
        },
      }),
    );
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    await fillForm(user);
    await submit(user);

    const email = screen.getByLabelText("E-mail profissional");
    const clinicName = screen.getByLabelText("Nome da clínica");
    expect(await screen.findByText("Este e-mail já está vinculado a uma conta.")).toBeInTheDocument();
    expect(email).toHaveAccessibleDescription("Este e-mail já está vinculado a uma conta.");
    expect(clinicName).toHaveAccessibleDescription("Nome de clínica reservado.");
    expect(screen.getByLabelText("Seu nome")).not.toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText(GENERAL_FAILURE)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Confira seu e-mail" })).not.toBeInTheDocument();
  });

  it.each<[string, Reply]>([
    [
      "422 sem campo do formulário",
      () => jsonResponse(422, { code: "VALIDATION_ERROR", details: { cnpj: ["CNPJ inválido."] } }),
    ],
    ["erro do servidor", () => jsonResponse(500, { code: "INTERNAL_ERROR" })],
    [
      "falha de rede",
      () => {
        throw new TypeError("Failed to fetch");
      },
    ],
  ])("mostra o alerta geral e mantém o formulário diante de %s", async (_case, reply) => {
    serveRegisterClinic(reply);
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    await fillForm(user);
    await submit(user);

    expect(await screen.findByText(GENERAL_FAILURE)).toBeInTheDocument();
    expect(screen.getByLabelText("Nome da clínica")).toHaveValue("Clínica Aurora");
    expect(screen.queryByText("CNPJ inválido.")).not.toBeInTheDocument();
  });

  it("avisa das tentativas em excesso com a contagem do Retry-After e trava o envio até o prazo acabar", async () => {
    serveRegisterClinic(throttled("90"));
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    await fillForm(user);
    await submit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Você poderá tentar novamente em 1 minuto e 30 segundos.",
    );
    expect(screen.getByRole("button", { name: "Criar conta" })).toBeDisabled();

    act(() => jest.advanceTimersByTime(89_000));
    expect(screen.getByRole("button", { name: "Criar conta" })).toBeDisabled();

    act(() => jest.advanceTimersByTime(1_000));
    expect(screen.getByRole("button", { name: "Criar conta" })).toBeEnabled();
  });

  it("reenvia o mesmo cadastro só depois de 30 segundos de cada envio", async () => {
    const calls = serveRegisterClinic(accepted);
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    await registerAndWaitForPanel(user);

    expect(screen.getByRole("button", { name: "Reenviar em 30s" })).toBeDisabled();
    act(() => jest.advanceTimersByTime(29_000));
    expect(screen.getByRole("button", { name: "Reenviar em 1s" })).toBeDisabled();
    act(() => jest.advanceTimersByTime(1_000));

    await user.click(screen.getByRole("button", { name: "Reenviar e-mail" }));

    expect(await screen.findByRole("button", { name: "Reenviar em 30s" })).toBeDisabled();
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual(calls[0]);
  });

  it("no reenvio limitado por tentativas, avisa da espera e mantém o reenvio travado", async () => {
    serveRegisterClinic(accepted, throttled("120"));
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    await registerAndWaitForPanel(user);
    act(() => jest.advanceTimersByTime(30_000));
    await user.click(screen.getByRole("button", { name: "Reenviar e-mail" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Você poderá tentar novamente em 2 minutos.",
    );
    expect(screen.getByRole("button", { name: "Reenviar e-mail" })).toBeDisabled();
  });

  it("mostra o alerta geral no painel quando o reenvio recebe erro sem campo do formulário", async () => {
    serveRegisterClinic(accepted, () =>
      jsonResponse(422, { code: "VALIDATION_ERROR", details: { cnpj: ["CNPJ inválido."] } }),
    );
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    await registerAndWaitForPanel(user);
    act(() => jest.advanceTimersByTime(30_000));
    await user.click(screen.getByRole("button", { name: "Reenviar e-mail" }));

    expect(await screen.findByText(GENERAL_FAILURE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Confira seu e-mail" })).toBeInTheDocument();
  });

  it("volta ao formulário preenchido ao usar outro e-mail, sem que um reenvio ainda em andamento reabra o painel", async () => {
    const held = heldReply();
    serveRegisterClinic(accepted, held.reply);
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    await registerAndWaitForPanel(user);
    act(() => jest.advanceTimersByTime(30_000));
    await user.click(screen.getByRole("button", { name: "Reenviar e-mail" }));
    await user.click(screen.getByRole("button", { name: "Usar outro e-mail" }));
    await held.release(jsonResponse(202));

    expect(screen.queryByRole("heading", { name: "Confira seu e-mail" })).not.toBeInTheDocument();

    expect(screen.getByLabelText("Nome da clínica")).toHaveValue("Clínica Aurora");
    expect(screen.getByLabelText("Seu nome")).toHaveValue("Ana Souza");
    expect(screen.getByLabelText("E-mail profissional")).toHaveValue("ana@clinica.com.br");
    expect(screen.getByRole("checkbox", { name: /Li e aceito/ })).toBeChecked();
    expect(screen.getByRole("button", { name: "Criar conta" })).toBeEnabled();
  });

  it("não envia o formulário vazio e pede cada campo obrigatório e o aceite dos termos", async () => {
    const calls = serveRegisterClinic(accepted);
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    await user.type(screen.getByLabelText("Seu nome"), "   ");
    await submit(user);

    expect(await screen.findByText("Informe o nome da clínica.")).toBeInTheDocument();
    expect(screen.getByText("Informe seu nome.")).toBeInTheDocument();
    expect(screen.getByText("Informe seu e-mail.")).toBeInTheDocument();
    expect(
      screen.getByText("Para criar a conta, aceite os Termos de uso e a Política de privacidade."),
    ).toBeInTheDocument();
    const termsCheckbox = screen.getByRole<HTMLButtonElement>("checkbox", { name: /Li e aceito/ });
    expect(termsCheckbox.labels[0]).toHaveTextContent(
      /^Li e aceito os Termos de uso e a Política de privacidade\.$/,
    );
    expect(calls).toEqual([]);
  });

  it("conta os caracteres a partir de 215, recusa acima de 255 e recusa e-mail inválido", async () => {
    const calls = serveRegisterClinic(accepted);
    const user = setupUser();
    renderWithProviders(<RegisterClinicFlow copyrightYear={2031} />);

    const clinicName = screen.getByLabelText("Nome da clínica");
    await user.click(clinicName);
    await user.paste("a".repeat(214));
    expect(screen.queryByText("214/255")).not.toBeInTheDocument();

    await user.type(clinicName, "a");
    expect(screen.getByText("215/255")).toBeInTheDocument();

    await user.paste("a".repeat(41));
    expect(screen.getByText("256/255")).toBeInTheDocument();

    await user.type(screen.getByLabelText("E-mail profissional"), "ana.clinica.com.br");
    await submit(user);

    expect(await screen.findByText("Use no máximo 255 caracteres.")).toBeInTheDocument();
    expect(clinicName).toHaveAccessibleDescription(expect.stringContaining("Use no máximo 255 caracteres."));
    expect(screen.getByLabelText("E-mail profissional")).toHaveAccessibleDescription(
      "Digite um e-mail válido, como nome@clinica.com.br.",
    );
    expect(calls).toEqual([]);
  });
});
