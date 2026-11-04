import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Toaster } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { toastsSettled } from "../../../../tests/support/toastHook";
import type { Client } from "@/shared/types/client";
import { ClientFormDrawer } from "./ClientFormDrawer";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), refresh: jest.fn() }),
}));

const CLIENTS_PATH = "/api/proxy/api/v1/clients";

const ANA: Client = {
  id: "c1",
  full_name: "Ana Lima Souza",
  cpf: "529.982.247-25",
  phone: "(11) 98765-4321",
  email: "ana@email.com",
  birth_date: "1990-05-10",
  age: 36,
  gender: "female",
  notes: null,
  guardian_name: null,
  guardian_cpf: null,
  is_active: true,
  is_vip: false,
  created_at: "2026-01-10T10:00:00Z",
  updated_at: "2026-01-10T10:00:00Z",
};

const GENERIC_422_MESSAGE = "Os dados fornecidos são inválidos.";

function validationError(details?: Record<string, string[]>) {
  return { error: true, code: "VALIDATION_ERROR", message: GENERIC_422_MESSAGE, ...(details && { details }) };
}

function DrawerUntilClosed({ client }: Readonly<{ client?: Client }>) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return <ClientFormDrawer open onOpenChange={setOpen} client={client} />;
}

function renderDrawer(client?: Client) {
  renderWithProviders(
    <>
      <DrawerUntilClosed client={client} />
      <Toaster />
    </>,
  );
}

type User = ReturnType<typeof userEvent.setup>;

async function submitNew(user: User) {
  renderDrawer();
  await fillAndSubmitNew(user);
}

async function fillAndSubmitNew(user: User) {
  for (const [label, value] of [
    ["Nome completo *", "Ana Lima Souza"],
    ["CPF *", "52998224725"],
    ["Data de nascimento *", "1990-05-10"],
    ["Telefone *", "11987654321"],
    ["E-mail", "ana@email.com"],
  ]) {
    await user.type(screen.getByLabelText(label), value);
  }
  await user.click(screen.getByRole("combobox", { name: "Gênero *" }));
  await user.click(await screen.findByRole("option", { name: "Feminino" }));
  await user.click(screen.getByRole("button", { name: "Cadastrar paciente" }));
}

async function submitEdit(user: User) {
  renderDrawer(ANA);
  await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
}

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

describe("ClientFormDrawer com o 422 do servidor", () => {
  it.each([
    { acao: "o cadastro", method: "POST", path: CLIENTS_PATH, submit: submitNew, title: "Novo paciente" },
    { acao: "a edição", method: "PUT", path: `${CLIENTS_PATH}/c1`, submit: submitEdit, title: "Editar paciente" },
  ])(
    "em $acao, marca CPF e e-mail com a mensagem do servidor, mantém a gaveta aberta e não mostra toast",
    async ({ method, path, submit, title }) => {
      mockFetch([
        {
          method,
          path,
          status: 422,
          body: validationError({
            cpf: ["O CPF informado já pertence a outro cadastro."],
            email: ["O e-mail informado não é válido."],
          }),
        },
      ]);
      const user = userEvent.setup();

      await submit(user);

      expect(await screen.findByText("O CPF informado já pertence a outro cadastro.")).toHaveAttribute(
        "id",
        "cpf-error",
      );
      expect(screen.getByText("O e-mail informado não é válido.")).toHaveAttribute("id", "email-error");
      expect(screen.getByRole("dialog", { name: title })).toBeInTheDocument();
      await toastsSettled();
      expect(screen.queryByText(GENERIC_422_MESSAGE)).not.toBeInTheDocument();
    },
  );

  it("com nascimento de adulto, o erro no CPF do responsável abre os campos do responsável com a mensagem e não mostra toast", async () => {
    mockFetch([
      {
        method: "PUT",
        path: `${CLIENTS_PATH}/c1`,
        status: 422,
        body: validationError({ guardian_cpf: ["O CPF do responsável não é válido."] }),
      },
    ]);
    const user = userEvent.setup();

    await submitEdit(user);

    expect(await screen.findByText("O CPF do responsável não é válido.")).toHaveAttribute("id", "guardian_cpf-error");
    await toastsSettled();
    expect(screen.queryByText(GENERIC_422_MESSAGE)).not.toBeInTheDocument();
  });

  it.each([
    {
      caso: "erro em campo fora do formulário",
      body: validationError({ is_vip: ["O plano não permite pacientes VIP."] }),
      toast: "O plano não permite pacientes VIP.",
    },
    { caso: "erro sem detalhe por campo", body: validationError(), toast: GENERIC_422_MESSAGE },
  ])("na edição, $caso vai para o toast e a gaveta continua aberta", async ({ body, toast }) => {
    mockFetch([{ method: "PUT", path: `${CLIENTS_PATH}/c1`, status: 422, body }]);
    const user = userEvent.setup();

    await submitEdit(user);

    expect(await screen.findByText(toast)).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Editar paciente" })).toBeInTheDocument();
  });
});

function postedBodies(): Record<string, unknown>[] {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "POST")
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
}

describe("ClientFormDrawer no cadastro", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-11-04T12:00:00Z"), advanceTimers: true });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("mostra o gênero em Selecionar e escolher a opção não troca o Select de não controlado para controlado", async () => {
    const consoleWarn = jest.spyOn(console, "warn");
    const user = userEvent.setup();
    renderDrawer();

    const gender = screen.getByRole("combobox", { name: "Gênero *" });
    expect(gender).toHaveTextContent("Selecionar");
    await user.click(gender);
    await user.click(await screen.findByRole("option", { name: "Feminino" }));

    expect(gender).toHaveTextContent("Feminino");
    expect(consoleWarn).not.toHaveBeenCalledWith(expect.stringMatching(/uncontrolled to controlled/));
    consoleWarn.mockRestore();
  });

  it("com o nascimento trocado de menor para adulto, cadastra sem o responsável que ficou digitado", async () => {
    mockFetch([{ method: "POST", path: CLIENTS_PATH, status: 201, body: { data: ANA } }]);
    const user = userEvent.setup();
    renderDrawer();
    await user.type(screen.getByLabelText("Data de nascimento *"), "2015-05-10");
    await user.type(await screen.findByLabelText("Nome do responsável *"), "Marta Lima");
    await user.type(screen.getByLabelText("CPF do responsável *"), "11144477736");

    await user.clear(screen.getByLabelText("Data de nascimento *"));
    await fillAndSubmitNew(user);

    expect(await screen.findByText("Paciente cadastrado com sucesso.")).toBeInTheDocument();
    expect(postedBodies()).toEqual([expect.objectContaining({ guardian_name: null, guardian_cpf: null })]);
  });
});
