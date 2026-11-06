import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClinicStep } from "./ClinicStep";

const refresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: jest.fn(), replace: jest.fn() }),
}));

jest.setTimeout(15000);

const SAVE_CLINIC = "/api/proxy/api/v1/onboarding/clinic";

interface SentRequest {
  method: string;
  url: string;
  body: unknown;
}

function fakeResponse(status: number, body: unknown): Response {
  const make = () =>
    ({
      status,
      ok: status >= 200 && status < 300,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => body,
      text: async () => JSON.stringify(body),
      clone: make,
    }) as unknown as Response;
  return make();
}

function serveSaveClinic(status: number, body: unknown) {
  const sent: SentRequest[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    sent.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (method !== "POST" || url !== SAVE_CLINIC) return fakeResponse(404, { code: "NOT_FOUND" });
    return fakeResponse(status, body);
  }) as typeof fetch;
  return sent;
}

const saved = { data: { step: "preferences", completed: false } };

const addressPayload = {
  legal_name: "Clínica Aurora LTDA",
  phone: "(41) 99999-8888",
  zip_code: "80000-000",
  street: "Rua das Flores",
  number: "120",
  complement: "Sala 3",
  district: "Centro",
  city: "Curitiba",
  state: "PR",
};

async function fillAllButDocumentAndState(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Razão social"), addressPayload.legal_name);
  await user.type(screen.getByLabelText("Telefone"), "41999998888");
  await user.type(screen.getByLabelText("CEP"), "80000000");
  await user.type(screen.getByLabelText("Logradouro"), addressPayload.street);
  await user.type(screen.getByLabelText("Número"), addressPayload.number);
  await user.type(screen.getByLabelText("Complemento"), addressPayload.complement);
  await user.type(screen.getByLabelText("Bairro"), addressPayload.district);
  await user.type(screen.getByLabelText("Cidade"), addressPayload.city);
}

async function fillAllButDocument(user: ReturnType<typeof userEvent.setup>) {
  await fillAllButDocumentAndState(user);
  await user.click(screen.getByRole("combobox", { name: "Estado" }));
  await user.click(await screen.findByRole("option", { name: "PR" }));
}

function fieldContainer(label: string) {
  return screen.getByLabelText(label).closest("div") as HTMLElement;
}

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

beforeEach(() => {
  refresh.mockReset();
});

describe("passo da clínica com CNPJ ainda não informado", () => {
  it("não envia sem CNPJ e pede o CNPJ no próprio campo", async () => {
    const sent = serveSaveClinic(200, saved);
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<ClinicStep cnpj={null} />);

    await fillAllButDocument(user);
    await user.click(screen.getByRole("button", { name: "Continuar" }));

    expect(await within(fieldContainer("CNPJ")).findByText("CNPJ é obrigatório")).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("enviado vazio marca cada campo obrigatório como inválido e descrito pelo próprio erro anunciado, sem tocar no opcional", async () => {
    serveSaveClinic(200, saved);
    const user = userEvent.setup();
    renderWithProviders(<ClinicStep cnpj={null} />);

    const requiredErrors: Array<[string, string]> = [
      ["Razão social", "Razão social deve ter no mínimo 2 caracteres"],
      ["CNPJ", "CNPJ é obrigatório"],
      ["Telefone", "Telefone é obrigatório"],
      ["CEP", "CEP é obrigatório"],
      ["Logradouro", "Logradouro é obrigatório"],
      ["Número", "Número é obrigatório"],
      ["Bairro", "Bairro é obrigatório"],
      ["Cidade", "Cidade é obrigatória"],
      ["Estado", "Selecione o estado"],
    ];

    const complement = screen.getByLabelText("Complemento");
    expect(screen.getByLabelText("Cidade")).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByLabelText("Cidade")).not.toHaveAttribute("aria-describedby");

    await user.click(screen.getByRole("button", { name: "Continuar" }));

    const alerts = await screen.findAllByRole("alert");
    expect(alerts.map((alert) => alert.textContent)).toEqual(
      requiredErrors.map(([, message]) => message),
    );
    for (const [label, message] of requiredErrors) {
      const field = screen.getByLabelText(label);
      expect(field).toHaveAttribute("aria-invalid", "true");
      expect(field).toHaveAccessibleDescription(message);
    }
    expect(complement).toHaveAttribute("aria-invalid", "false");
    expect(complement).not.toHaveAttribute("aria-describedby");
  });

  it("aceita CNPJ alfanumérico com máscara e o envia junto dos dados e do endereço da clínica", async () => {
    const sent = serveSaveClinic(200, saved);
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<ClinicStep cnpj={null} />);

    const cnpjInput = screen.getByLabelText("CNPJ");
    expect(cnpjInput).not.toHaveAttribute("readonly");
    await user.type(cnpjInput, "12.ABC.345/01DE-35");
    await fillAllButDocument(user);
    await user.click(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(sent).toEqual([
      {
        method: "POST",
        url: SAVE_CLINIC,
        body: { ...addressPayload, document: "12.ABC.345/01DE-35" },
      },
    ]);
  });

  it("mostra no campo CNPJ e nos demais campos a mensagem do backend como veio, sem alerta geral", async () => {
    serveSaveClinic(422, {
      code: "VALIDATION_ERROR",
      message: "Os dados enviados são inválidos.",
      details: {
        document: ["Este CNPJ já está cadastrado em outra clínica."],
        city: ["Cidade não encontrada."],
      },
    });
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<ClinicStep cnpj={null} />);

    await user.type(screen.getByLabelText("CNPJ"), "12.ABC.345/01DE-35");
    await fillAllButDocument(user);
    await user.click(screen.getByRole("button", { name: "Continuar" }));

    expect(
      await within(fieldContainer("CNPJ")).findByText("Este CNPJ já está cadastrado em outra clínica."),
    ).toBeInTheDocument();
    expect(within(fieldContainer("Cidade")).getByText("Cidade não encontrada.")).toBeInTheDocument();
    expect(screen.queryByText("Os dados enviados são inválidos.")).not.toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("passo da clínica com CNPJ já cadastrado", () => {
  it("exibe o CNPJ do cadastro somente para leitura e reenvia o mesmo valor recebido", async () => {
    const sent = serveSaveClinic(200, saved);
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<ClinicStep cnpj="12345678000195" />);

    const cnpjInput = screen.getByLabelText("CNPJ");
    expect(cnpjInput).toHaveAttribute("readonly");
    expect(cnpjInput).toHaveValue("12.345.678/0001-95");

    await fillAllButDocument(user);
    await user.click(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(sent).toEqual([
      {
        method: "POST",
        url: SAVE_CLINIC,
        body: { ...addressPayload, document: "12345678000195" },
      },
    ]);
  });

  it("enviado sem estado leva o foco ao seletor de estado e não envia", async () => {
    const sent = serveSaveClinic(200, saved);
    const user = userEvent.setup();
    renderWithProviders(<ClinicStep cnpj="12345678000195" />);

    await fillAllButDocumentAndState(user);
    await user.click(screen.getByRole("button", { name: "Continuar" }));

    expect(await screen.findByText("Selecione o estado")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Estado" })).toHaveFocus();
    expect(sent).toEqual([]);
  });

  it("erro do servidor anuncia como alerta o texto genérico, sem a mensagem dele", async () => {
    serveSaveClinic(500, { code: "INTERNAL_ERROR", message: "Erro interno no servidor." });
    const user = userEvent.setup();
    renderWithProviders(<ClinicStep cnpj="12345678000195" />);

    await fillAllButDocument(user);
    await user.click(screen.getByRole("button", { name: "Continuar" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Não foi possível salvar. Tente de novo.");
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("passo da clínica com CNPJ cadastrado fora do formato", () => {
  it.each([["12.345.678/0001-95XX"], ["   "]])(
    "envia o CNPJ %j como veio do cadastro e mostra no campo a recusa do backend",
    async (registeredCnpj) => {
      const sent = serveSaveClinic(422, {
        code: "VALIDATION_ERROR",
        message: "Os dados enviados são inválidos.",
        details: { document: ["Informe um CNPJ válido."] },
      });
      const user = userEvent.setup({ delay: null });
      renderWithProviders(<ClinicStep cnpj={registeredCnpj} />);

      await fillAllButDocument(user);
      await user.click(screen.getByRole("button", { name: "Continuar" }));

      expect(await within(fieldContainer("CNPJ")).findByText("Informe um CNPJ válido.")).toBeInTheDocument();
      expect(sent).toEqual([
        {
          method: "POST",
          url: SAVE_CLINIC,
          body: { ...addressPayload, document: registeredCnpj },
        },
      ]);
      expect(refresh).not.toHaveBeenCalled();
    },
  );
});
