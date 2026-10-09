import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PatientRegisterPage from "./page";
import { renderWithProviders } from "../../../../../tests/support/render";

const REGISTER_PATIENT = "/api/proxy/api/v1/portal/register";
const CLINIC_ID = "3f6c2a9e-8b1d-4c7a-9e2f-1a2b3c4d5e6f";
const SUBMIT = "Criar acesso";

type Reply = () => Response | Promise<Response>;

interface RegisterCall {
  method: string;
  url: string;
  body: unknown;
}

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

const accepted: Reply = () =>
  jsonResponse(202, { data: { message: "Enviamos um e-mail para você confirmar o cadastro." } });
const throttled = (seconds: string): Reply => () =>
  jsonResponse(429, { code: "TOO_MANY_REQUESTS" }, { "Retry-After": seconds });
const invalid = (details: Record<string, string[]>): Reply => () =>
  jsonResponse(422, { code: "VALIDATION_ERROR", message: "Os dados fornecidos são inválidos.", details });

function serveRegisterPatient(...replies: Reply[]) {
  const calls: RegisterCall[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (method !== "POST" || url !== REGISTER_PATIENT) return jsonResponse(404, { code: "NOT_FOUND" });
    const served = calls.filter((call) => call.method === "POST" && call.url === REGISTER_PATIENT).length;
    return replies[Math.min(served, replies.length) - 1]();
  }) as typeof fetch;
  return calls;
}

async function renderPage(clinic?: string) {
  const page = await PatientRegisterPage({
    searchParams: Promise.resolve(clinic === undefined ? {} : { clinic }),
  });
  return renderWithProviders(page);
}

function setupUser() {
  return userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
}

async function fillForm(
  user: ReturnType<typeof setupUser>,
  { name = "Bia Lima", email = "bia@email.com.br", cpf = "52998224725", phone = "" } = {},
) {
  await user.type(screen.getByLabelText("Nome completo"), name);
  await user.type(screen.getByLabelText("E-mail"), email);
  await user.type(screen.getByLabelText("CPF"), cpf);
  if (phone) await user.type(screen.getByLabelText("Telefone (opcional)"), phone);
}

async function submit(user: ReturnType<typeof setupUser>) {
  await user.click(screen.getByRole("button", { name: SUBMIT }));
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

describe("cadastro do paciente pelo link da clínica", () => {
  it.each([
    ["sem o parâmetro da clínica", undefined],
    ["com uma clínica que não é uuid", "clinica-aurora"],
  ])("%s, explica que o cadastro é feito pelo link da clínica e não mostra o formulário", async (_case, clinic) => {
    const calls = serveRegisterPatient(accepted);
    await renderPage(clinic);

    expect(screen.getByText(/feito pelo link que a sua clínica envia/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: SUBMIT })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("CPF")).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("envia nome, e-mail, CPF só com dígitos e a clínica do link, sem senha nem telefone vazio, e pede para conferir o e-mail sem dizer que a conta foi criada", async () => {
    const calls = serveRegisterPatient(accepted);
    const user = setupUser();
    await renderPage(CLINIC_ID);

    await fillForm(user, { name: " Bia Lima ", cpf: "529.982.247-25" });
    await submit(user);

    expect(await screen.findByRole("heading", { name: "Confira seu e-mail" })).toBeInTheDocument();
    expect(calls).toEqual([
      {
        method: "POST",
        url: REGISTER_PATIENT,
        body: { name: "Bia Lima", email: "bia@email.com.br", cpf: "52998224725", clinic_id: CLINIC_ID },
      },
    ]);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Se o endereço bia@email.com.br puder ser cadastrado, você vai receber um link para confirmar e definir sua senha. Se ele já tiver conta, vai receber orientação para entrar.",
    );
    expect(screen.getByText(/48 horas/)).toBeInTheDocument();
    expect(screen.queryByText(/conta (foi )?criada/i)).not.toBeInTheDocument();
  });

  it("reenvia o mesmo cadastro, com o telefone, e trava o reenvio quando o limite de tentativas é atingido", async () => {
    const calls = serveRegisterPatient(accepted, accepted, throttled("120"));
    const user = setupUser();
    await renderPage(CLINIC_ID);

    await fillForm(user, { phone: "11988887777" });
    await submit(user);
    await screen.findByRole("heading", { name: "Confira seu e-mail" });
    act(() => jest.advanceTimersByTime(30_000));
    await user.click(screen.getByRole("button", { name: "Reenviar e-mail" }));
    await screen.findByRole("button", { name: "Reenviar em 30s" });

    expect(calls).toHaveLength(2);
    expect(calls[0].body).toEqual(expect.objectContaining({ phone: "(11) 98888-7777" }));
    expect(calls[1]).toEqual(calls[0]);

    act(() => jest.advanceTimersByTime(30_000));
    await user.click(screen.getByRole("button", { name: "Reenviar e-mail" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Você poderá tentar novamente em 2 minutos.",
    );
    expect(screen.getByRole("button", { name: "Reenviar e-mail" })).toBeDisabled();
  });

  it("recusa CPF inválido, e-mail malformado e telefone sem DDD antes de enviar", async () => {
    const calls = serveRegisterPatient(accepted);
    const user = setupUser();
    await renderPage(CLINIC_ID);

    await fillForm(user, { email: "bia.email.com.br", cpf: "11111111111", phone: "98888" });
    await submit(user);

    expect(await screen.findByText("Confira o CPF: os dígitos não formam um CPF válido.")).toBeInTheDocument();
    expect(screen.getByLabelText("E-mail")).toHaveAccessibleDescription(
      expect.stringContaining("Digite um e-mail válido"),
    );
    expect(screen.getByLabelText("Telefone (opcional)")).toHaveAccessibleDescription(
      expect.stringContaining("Digite o telefone com DDD"),
    );
    expect(calls).toEqual([]);
  });

  it("mostra em cada campo a mensagem de validação do backend", async () => {
    serveRegisterPatient(
      invalid({
        cpf: ["O CPF informado não é válido."],
        email: ["O domínio deste e-mail não recebe mensagens."],
      }),
    );
    const user = setupUser();
    await renderPage(CLINIC_ID);

    await fillForm(user);
    await submit(user);

    expect(await screen.findByText("O CPF informado não é válido.")).toBeInTheDocument();
    expect(screen.getByLabelText("CPF")).toHaveAccessibleDescription(
      expect.stringContaining("O CPF informado não é válido."),
    );
    expect(screen.getByLabelText("E-mail")).toHaveAccessibleDescription(
      expect.stringContaining("O domínio deste e-mail não recebe mensagens."),
    );
    expect(screen.queryByRole("heading", { name: "Confira seu e-mail" })).not.toBeInTheDocument();
  });

  it("troca o formulário pelo aviso da clínica com a mensagem do backend quando a clínica recusa o cadastro", async () => {
    serveRegisterPatient(
      invalid({ clinic_id: ["Esta clínica não está aceitando novos cadastros pelo portal."] }),
    );
    const user = setupUser();
    await renderPage(CLINIC_ID);

    await fillForm(user);
    await submit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Esta clínica não está aceitando novos cadastros pelo portal.",
    );
    expect(screen.queryByRole("button", { name: SUBMIT })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Já tenho conta — entrar" })).toHaveAttribute("href", "/login");
  });

  it("avisa das tentativas em excesso com a contagem do Retry-After e trava o envio até o prazo acabar", async () => {
    serveRegisterPatient(throttled("90"));
    const user = setupUser();
    await renderPage(CLINIC_ID);

    await fillForm(user);
    await submit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Você poderá tentar novamente em 1 minuto e 30 segundos.",
    );
    expect(screen.getByRole("button", { name: SUBMIT })).toBeDisabled();

    act(() => jest.advanceTimersByTime(89_000));
    expect(screen.getByRole("button", { name: SUBMIT })).toBeDisabled();

    act(() => jest.advanceTimersByTime(1_000));
    expect(screen.getByRole("button", { name: SUBMIT })).toBeEnabled();
  });
});
