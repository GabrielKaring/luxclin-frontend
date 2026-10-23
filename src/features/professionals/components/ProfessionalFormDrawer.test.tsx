import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Toaster } from "sonner";
import { type FakeRoute, mockFetch } from "../../../../tests/support/fetch";
import { professional } from "../../../../tests/support/factories";
import { renderWithProviders } from "../../../../tests/support/render";
import type { Professional } from "@/shared/types/professional";
import { ProfessionalFormDrawer } from "./ProfessionalFormDrawer";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/professionals",
}));

const MANAGES_ALL = ["users.manage", "settings.manage-team"];

const MATRIX = {
  modules: [
    {
      key: "appointments",
      label: "Agenda",
      permissions: [
        { key: "appointments.view-own", label: "Ver a própria agenda" },
        { key: "appointments.create", label: "Criar agendamentos" },
      ],
    },
    {
      key: "patients",
      label: "Pacientes",
      permissions: [{ key: "patients.view", label: "Ver pacientes" }],
    },
    {
      key: "financial",
      label: "Financeiro",
      available: false,
      required_plan: "profissional",
      permissions: [{ key: "financial.view-own-commissions", label: "Ver as próprias comissões" }],
    },
  ],
  roles: [
    { name: "professional", editable: true, permissions: ["appointments.view-own", "financial.view-own-commissions"] },
    { name: "receptionist", editable: true, permissions: ["appointments.create"] },
    { name: "admin", editable: true, permissions: ["patients.view"] },
  ],
};

const PROCEDURES: FakeRoute = {
  path: "/api/proxy/api/v1/procedures?",
  body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 } },
};

const MATRIX_ROUTE: FakeRoute = { path: "/api/proxy/api/v1/settings/permissions", body: { data: MATRIX } };

const CREATED: FakeRoute = {
  method: "POST",
  path: "/api/proxy/api/v1/professionals",
  status: 201,
  body: { data: professional({ email: "bia@clinica.com", role: "receptionist" }) },
};

function matrixGets(): number {
  return (globalThis.fetch as jest.Mock).mock.calls.filter(
    ([url, init]) =>
      String(url).includes("/settings/permissions") && ((init as RequestInit | undefined)?.method ?? "GET") === "GET",
  ).length;
}

function postBodies(): unknown[] {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "POST")
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
}

function DrawerUntilClosed({ editing, onClose }: Readonly<{ editing?: Professional; onClose: () => void }>) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <ProfessionalFormDrawer
      professional={editing}
      jobTitleSuggestions={[]}
      onClose={() => {
        onClose();
        setOpen(false);
      }}
    />
  );
}

function renderDrawer({ permissions = MANAGES_ALL, editing }: { permissions?: string[]; editing?: Professional } = {}) {
  const onClose = jest.fn();
  renderWithProviders(
    <>
      <DrawerUntilClosed editing={editing} onClose={onClose} />
      <Toaster />
    </>,
    { permissions },
  );
  return { onClose };
}

async function fillRequired(user: ReturnType<typeof userEvent.setup>) {
  for (const [label, value] of [
    ["Nome completo *", "Bia Souza"],
    ["E-mail *", "bia@clinica.com"],
    ["Função *", "Esteticista"],
  ]) {
    await user.click(screen.getByLabelText(label));
    await user.paste(value);
  }
}

async function chooseRole(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole("combobox", { name: "Papel" }));
  await user.click(await screen.findByRole("option", { name }));
}

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

beforeEach(() => {
  push.mockClear();
});

describe("ProfessionalFormDrawer no cadastro", () => {
  it("oferece Administrador, Profissional e Recepcionista com Profissional pré-selecionado", async () => {
    mockFetch([PROCEDURES, MATRIX_ROUTE]);
    const user = userEvent.setup();
    renderDrawer();

    const role = screen.getByRole("combobox", { name: "Papel" });

    expect(role).toBeEnabled();
    expect(role).toHaveTextContent("Profissional");
    expect(await screen.findByRole("heading", { name: "O que Profissional pode fazer nesta clínica" })).toBeInTheDocument();
    await user.click(role);
    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual([
      "Administrador",
      "Profissional",
      "Recepcionista",
    ]);
  });

  it("sem poder gerenciar usuários trava o papel em Profissional e explica o motivo", () => {
    mockFetch([PROCEDURES, MATRIX_ROUTE]);
    renderDrawer({ permissions: ["settings.manage-team"] });

    const role = screen.getByRole("combobox", { name: "Papel" });

    expect(role).toBeDisabled();
    expect(role).toHaveTextContent("Profissional");
    expect(role).toHaveAccessibleDescription("Para escolher outro papel, é preciso poder gerenciar usuários.");
  });

  it("resume o que o papel escolhido pode fazer, por módulo e sem módulo fora do plano, e troca o resumo com o papel sem buscar de novo", async () => {
    mockFetch([PROCEDURES, MATRIX_ROUTE]);
    const user = userEvent.setup();
    renderDrawer();

    expect(screen.getByText("Carregando o que este papel pode fazer")).toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Agenda" })).toHaveTextContent("Ver a própria agenda");
    expect(screen.queryByRole("list", { name: "Pacientes" })).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Financeiro" })).not.toBeInTheDocument();
    expect(screen.queryByText("Ver as próprias comissões")).not.toBeInTheDocument();
    expect(
      screen.getByText("As permissões são do papel: ajustá-las vale para todos com este papel."),
    ).toBeInTheDocument();

    await chooseRole(user, "Recepcionista");

    expect(screen.getByRole("heading", { name: "O que Recepcionista pode fazer nesta clínica" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Agenda" })).toHaveTextContent("Criar agendamentos");
    expect(screen.getByRole("list", { name: "Agenda" })).not.toHaveTextContent("Ver a própria agenda");
    expect(matrixGets()).toBe(1);
  });

  it("falha ao carregar o resumo oferece nova tentativa e não impede o cadastro", async () => {
    mockFetch([
      PROCEDURES,
      { path: "/api/proxy/api/v1/settings/permissions", status: 403, body: { error: true, code: "FORBIDDEN", message: "Acesso negado." } },
      CREATED,
    ]);
    const user = userEvent.setup();
    const { onClose } = renderDrawer();

    expect(await screen.findByText("Não foi possível carregar o que este papel pode fazer.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(matrixGets()).toBe(2);

    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: "Cadastrar" }));

    expect(await screen.findByText("Convite enviado para bia@clinica.com")).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
  });

  it("envia o papel escolhido no cadastro e o toast leva a Permissões pela ação Ajustar permissões", async () => {
    mockFetch([PROCEDURES, MATRIX_ROUTE, CREATED]);
    const user = userEvent.setup();
    renderDrawer();

    await fillRequired(user);
    await chooseRole(user, "Recepcionista");
    await user.click(screen.getByRole("button", { name: "Cadastrar" }));

    await user.click(await screen.findByRole("button", { name: "Ajustar permissões" }));

    expect(postBodies()).toEqual([expect.objectContaining({ role: "receptionist", email: "bia@clinica.com" })]);
    expect(push).toHaveBeenCalledWith("/settings?section=permissions");
  });

  it("com Recepcionista avisa sobre prontuário e comissão e leva a Permissões", async () => {
    mockFetch([PROCEDURES, MATRIX_ROUTE]);
    const user = userEvent.setup();
    renderDrawer();

    await chooseRole(user, "Recepcionista");

    expect(screen.getByText(/A recepcionista que atende só abre o prontuário e vê a própria comissão/)).toHaveTextContent(
      "A recepcionista que atende só abre o prontuário e vê a própria comissão se isso estiver liberado para o papel em Permissões.",
    );
    expect(screen.getByRole("link", { name: "Permissões" })).toHaveAttribute("href", "/settings?section=permissions");
  });

  it("sem gerenciar a equipe mostra o papel sem resumo, sem atalho para Permissões e sem buscar a matriz", async () => {
    mockFetch([PROCEDURES, MATRIX_ROUTE, CREATED]);
    const user = userEvent.setup();
    renderDrawer({ permissions: ["users.manage"] });

    await chooseRole(user, "Recepcionista");

    expect(screen.queryByRole("heading", { name: /pode fazer nesta clínica/ })).not.toBeInTheDocument();
    expect(screen.queryByText("As permissões são do papel: ajustá-las vale para todos com este papel.")).not.toBeInTheDocument();
    expect(screen.getByText(/A recepcionista que atende/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Permissões" })).not.toBeInTheDocument();

    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: "Cadastrar" }));

    expect(await screen.findByText("Convite enviado para bia@clinica.com")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ajustar permissões" })).not.toBeInTheDocument();
    expect(matrixGets()).toBe(0);
  });

  it("403 no cadastro avisa que o papel não pode ser usado e mantém o que foi digitado", async () => {
    mockFetch([
      PROCEDURES,
      MATRIX_ROUTE,
      { method: "POST", path: "/api/proxy/api/v1/professionals", status: 403, body: { error: true, code: "FORBIDDEN", message: "Acesso negado." } },
    ]);
    const user = userEvent.setup();
    const { onClose } = renderDrawer();

    await fillRequired(user);
    await chooseRole(user, "Administrador");
    await user.click(screen.getByRole("button", { name: "Cadastrar" }));

    expect(await screen.findByText("Você não tem permissão para cadastrar com este papel.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Nome completo *")).toHaveValue("Bia Souza");
    expect(screen.getByLabelText("E-mail *")).toHaveValue("bia@clinica.com");
    expect(screen.getByRole("combobox", { name: "Papel" })).toHaveTextContent("Administrador");
  });

  it("422 em details.role aparece no campo Papel", async () => {
    mockFetch([
      PROCEDURES,
      MATRIX_ROUTE,
      {
        method: "POST",
        path: "/api/proxy/api/v1/professionals",
        status: 422,
        body: {
          error: true,
          code: "VALIDATION_ERROR",
          message: "Os dados fornecidos são inválidos.",
          details: { role: ["O papel informado não pode ser atribuído."] },
        },
      },
    ]);
    const user = userEvent.setup();
    renderDrawer();

    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: "Cadastrar" }));

    expect(await screen.findByRole("combobox", { name: "Papel" })).toHaveAccessibleDescription(
      "O papel informado não pode ser atribuído.",
    );
  });
});

describe("ProfessionalFormDrawer na edição", () => {
  it("perfil sem função deixa o campo vazio, pede a função ligada ao campo e não salva sem ela", async () => {
    mockFetch([PROCEDURES, MATRIX_ROUTE]);
    const user = userEvent.setup();
    renderDrawer({ editing: professional({ role: "owner", job_title: null }) });

    expect(screen.getByLabelText("Função *")).toHaveValue("");
    expect(screen.getByLabelText("Função *")).toHaveAccessibleDescription("Informe a função para salvar o perfil.");
    expect(screen.queryByRole("combobox", { name: "Papel" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Função é obrigatória")).toBeInTheDocument();
    expect(screen.getByLabelText("Função *")).toHaveAccessibleDescription("Função é obrigatória");
    expect((globalThis.fetch as jest.Mock).mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "PUT")).toBe(false);
  });

  it("salva o perfil sem enviar o papel", async () => {
    mockFetch([
      PROCEDURES,
      MATRIX_ROUTE,
      { method: "PUT", path: "/api/proxy/api/v1/professionals/p1", body: { data: professional({ role: "admin" }) } },
    ]);
    const user = userEvent.setup();
    const { onClose } = renderDrawer({ editing: professional({ role: "admin", job_title: "Biomédica" }) });

    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(await screen.findByText("Profissional atualizado com sucesso.")).toBeInTheDocument();
    const puts = (globalThis.fetch as jest.Mock).mock.calls.filter(
      ([, init]) => (init as RequestInit | undefined)?.method === "PUT",
    );
    expect(puts).toHaveLength(1);
    expect(JSON.parse(String((puts[0][1] as RequestInit).body))).toEqual(
      expect.objectContaining({ job_title: "Biomédica" }),
    );
    expect(JSON.parse(String((puts[0][1] as RequestInit).body))).not.toHaveProperty("role");
    expect(onClose).toHaveBeenCalled();
  });
});
