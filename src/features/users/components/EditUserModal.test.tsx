import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Toaster } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import type { ClinicBilling } from "@/shared/types/billing";
import type { User } from "@/shared/types/user";
import { type FakeRoute, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { EditUserModal } from "./EditUserModal";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/settings",
}));

const MANAGES_TEAM = ["users.manage", "settings.manage-team"];

function staff(id: string, role: string, overrides: Partial<User> = {}): User {
  return {
    id,
    name: id === "u1" ? "Gabriel" : "Bia Souza",
    email: `${id}@clinica.com`,
    clinic_id: "c1",
    roles: [role],
    permissions: [],
    is_active: true,
    is_professional: false,
    pending_activation: false,
    email_verified_at: null,
    created_at: "2026-10-01T10:00:00Z",
    ...overrides,
  };
}

const PROCEDURES: FakeRoute = {
  path: "/api/proxy/api/v1/procedures?",
  body: {
    data: [
      { id: "pr1", name: "Limpeza de pele" },
      { id: "pr2", name: "Peeling" },
    ],
    meta: { current_page: 1, last_page: 1, per_page: 15, total: 2 },
  },
};

const MATRIX: FakeRoute = {
  path: "/api/proxy/api/v1/settings/permissions",
  body: {
    data: {
      modules: [
        { key: "appointments", label: "Agenda", permissions: [{ key: "appointments.view-own", label: "Ver a própria agenda" }] },
      ],
      roles: [
        { name: "professional", editable: true, permissions: ["appointments.view-own"] },
        { name: "receptionist", editable: true, permissions: [] },
        { name: "admin", editable: true, permissions: [] },
      ],
    },
  },
};

const UPDATED: FakeRoute = {
  method: "PUT",
  path: "/api/proxy/api/v1/users/u2",
  body: { data: staff("u2", "professional") },
};

function validationError(details: Record<string, string[]>): FakeRoute {
  return {
    method: "PUT",
    path: "/api/proxy/api/v1/users/u2",
    status: 422,
    body: { error: true, code: "VALIDATION_ERROR", message: "Os dados fornecidos são inválidos.", details },
  };
}

function ModalUntilClosed({ target, onClose }: Readonly<{ target: User; onClose: () => void }>) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <EditUserModal
      user={target}
      onClose={() => {
        onClose();
        setOpen(false);
      }}
    />
  );
}

function renderEdit(
  target: User,
  { actorRole = "admin", put = UPDATED, billing = null }: { actorRole?: string; put?: FakeRoute; billing?: ClinicBilling | null } = {},
) {
  mockFetch([{ path: "/api/proxy/api/v1/me", body: { data: staff("u1", actorRole) } }, PROCEDURES, MATRIX, put]);
  const onClose = jest.fn();
  const { client } = renderWithProviders(
    <ClinicBillingProvider billing={billing}>
      <ModalUntilClosed target={target} onClose={onClose} />
      <Toaster />
    </ClinicBillingProvider>,
    { permissions: MANAGES_TEAM },
  );
  return { client, onClose };
}

function putBodies(): Record<string, unknown>[] {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "PUT")
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
}

function toastCount(): number {
  return document.querySelectorAll("[data-sonner-toast]").length;
}

function fieldOf(label: string): HTMLElement {
  return screen.getByText(label).parentElement as HTMLElement;
}

async function type(user: ReturnType<typeof userEvent.setup>, label: string, value: string) {
  await user.click(screen.getByLabelText(label));
  await user.paste(value);
}

async function save(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Salvar" }));
}

async function waitForMe(client: ReturnType<typeof renderEdit>["client"]) {
  await waitFor(() => expect(client.getQueryState(["me"])?.status).toBe("success"));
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
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

describe("EditUserModal no papel", () => {
  it("trocar Recepcionista por Profissional mostra o resumo do papel novo e pede o perfil", async () => {
    const user = userEvent.setup();
    renderEdit(staff("u2", "receptionist"));

    await chooseRole(user, "Profissional");

    expect(await screen.findByRole("heading", { name: "O que Profissional pode fazer nesta clínica" })).toBeInTheDocument();
    expect(screen.getByLabelText("Função *")).toBeInTheDocument();
    expect(screen.getByLabelText("Registro profissional")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Procedimentos que realiza" })).toBeInTheDocument();
  });
});

describe("EditUserModal nos campos de perfil", () => {
  it("Profissional sem perfil precisa da função até para só desativar e, confirmada a desativação, envia o perfil", async () => {
    const user = userEvent.setup();
    renderEdit(staff("u2", "professional"));

    await user.click(screen.getByRole("checkbox", { name: "Usuário ativo" }));
    await save(user);

    expect(await within(fieldOf("Função *")).findByText("Função é obrigatória")).toBeInTheDocument();
    expect(putBodies()).toEqual([]);

    await type(user, "Função *", "Esteticista");
    await type(user, "Registro profissional", "CRBM 123");
    await user.click(await screen.findByRole("checkbox", { name: "Peeling" }));
    await save(user);

    const confirm = await screen.findByRole("dialog", { name: "Desativar usuário" });
    expect(confirm).toHaveTextContent("Bia Souza perde o acesso ao sistema na hora.");
    expect(putBodies()).toEqual([]);

    await user.click(within(confirm).getByRole("button", { name: "Desativar" }));

    await waitFor(() => expect(putBodies()).toHaveLength(1));
    expect(putBodies()[0]).toEqual(
      expect.objectContaining({
        name: "Bia Souza",
        role: "professional",
        is_active: false,
        job_title: "Esteticista",
        council_registration: "CRBM 123",
        procedure_ids: ["pr2"],
      }),
    );
  });

  it("Proprietário sem perfil vê Também atende e, marcado, envia is_professional com o perfil", async () => {
    const user = userEvent.setup();
    renderEdit(staff("u2", "owner"), { actorRole: "owner" });

    const attends = await screen.findByRole("checkbox", { name: "Também atende" });
    expect(attends).not.toBeChecked();
    expect(screen.queryByLabelText("Função *")).not.toBeInTheDocument();

    await user.click(attends);
    await type(user, "Função *", "Biomédica");
    await user.click(await screen.findByRole("checkbox", { name: "Limpeza de pele" }));
    await save(user);

    await waitFor(() => expect(putBodies()).toHaveLength(1));
    expect(putBodies()[0]).toEqual(
      expect.objectContaining({
        role: "owner",
        is_professional: true,
        job_title: "Biomédica",
        procedure_ids: ["pr1"],
      }),
    );
  });

  it.each([
    ["Profissional", "professional"],
    ["Proprietário", "owner"],
  ])("%s que já tem perfil não vê os campos e o PUT leva só nome, papel e ativo", async (_label, role) => {
    const user = userEvent.setup();
    const { client } = renderEdit(staff("u2", role, { is_professional: true }), { actorRole: "owner" });
    await waitForMe(client);

    expect(screen.queryByRole("checkbox", { name: "Também atende" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Função *")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Procedimentos que realiza" })).not.toBeInTheDocument();

    await save(user);

    await waitFor(() => expect(putBodies()).toHaveLength(1));
    expect(putBodies()[0]).toEqual({ name: "Bia Souza", role, is_active: true });
  });
});

describe("EditUserModal ao desativar", () => {
  it("usuário já inativo salva com a caixa desmarcada sem pedir confirmação", async () => {
    const user = userEvent.setup();
    const { client } = renderEdit(staff("u2", "receptionist", { is_active: false }));
    await waitForMe(client);

    expect(screen.getByRole("checkbox", { name: "Usuário ativo" })).not.toBeChecked();
    await save(user);

    await waitFor(() => expect(putBodies()).toHaveLength(1));
    expect(putBodies()[0]).toEqual(expect.objectContaining({ is_active: false }));
    expect(screen.queryByRole("dialog", { name: "Desativar usuário" })).not.toBeInTheDocument();
  });
});

describe("EditUserModal na resposta do servidor", () => {
  it("422 em papel, função, registro e procedimento indexado aparece em cada campo, sem toast", async () => {
    const user = userEvent.setup();
    const { onClose } = renderEdit(staff("u2", "professional"), {
      put: validationError({
        role: ["O papel informado não pode ser atribuído."],
        job_title: ["A função é obrigatória."],
        council_registration: ["O registro é longo demais."],
        "procedure_ids.0": ["O procedimento selecionado é inválido."],
      }),
    });

    await type(user, "Função *", "Esteticista");
    await user.click(await screen.findByRole("checkbox", { name: "Peeling" }));
    await save(user);

    expect(await screen.findByRole("combobox", { name: "Papel" })).toHaveAccessibleDescription(
      "O papel informado não pode ser atribuído.",
    );
    expect(within(fieldOf("Função *")).getByText("A função é obrigatória.")).toBeInTheDocument();
    expect(within(fieldOf("Registro profissional")).getByText("O registro é longo demais.")).toBeInTheDocument();
    expect(
      within(screen.getByRole("group", { name: "Procedimentos que realiza" })).getByText("O procedimento selecionado é inválido."),
    ).toBeInTheDocument();
    expect(toastCount()).toBe(0);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("422 misto põe a função no campo, a primeira mensagem dos procedimentos no grupo e o resto num toast", async () => {
    const user = userEvent.setup();
    const { onClose } = renderEdit(staff("u2", "professional"), {
      put: validationError({
        job_title: ["A função é obrigatória."],
        "procedure_ids.0": ["O primeiro procedimento é inválido."],
        "procedure_ids.1": ["O segundo procedimento é inválido."],
        email: ["Este e-mail já está em uso."],
      }),
    });

    await type(user, "Função *", "Esteticista");
    await save(user);

    expect(await within(fieldOf("Função *")).findByText("A função é obrigatória.")).toBeInTheDocument();
    const procedures = screen.getByRole("group", { name: "Procedimentos que realiza" });
    expect(within(procedures).getByText("O primeiro procedimento é inválido.")).toBeInTheDocument();
    expect(within(procedures).queryByText("O segundo procedimento é inválido.")).not.toBeInTheDocument();
    await waitFor(() => expect(toastCount()).toBe(1));
    expect(screen.getByText("Este e-mail já está em uso.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("422 fora dos campos de papel e perfil vira um toast só e mantém o modal aberto", async () => {
    const user = userEvent.setup();
    const { onClose } = renderEdit(staff("u2", "receptionist"), {
      put: validationError({ name: ["O nome é inválido."] }),
    });

    await save(user);

    await waitFor(() => expect(toastCount()).toBe(1));
    expect(screen.getByText("O nome é inválido.")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("403 de teste gratuito encerrado mostra ao owner o motivo e o caminho para assinar, com o modal aberto", async () => {
    const user = userEvent.setup();
    const { onClose } = renderEdit(staff("u2", "receptionist"), {
      actorRole: "owner",
      billing: { canManage: true, contactName: "Marta Ribeiro" },
      put: {
        method: "PUT",
        path: "/api/proxy/api/v1/users/u2",
        status: 403,
        body: { error: true, code: "TRIAL_EXPIRED", message: "O período de teste terminou." },
      },
    });

    await save(user);

    expect(await screen.findByText("O teste gratuito terminou e a clínica está em somente leitura.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Assinar" })).toHaveAttribute("href", "/billing/plans");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("sucesso fecha e invalida usuários, profissionais e procedimentos", async () => {
    const user = userEvent.setup();
    const { client, onClose } = renderEdit(staff("u2", "receptionist"));
    for (const key of [["users"], ["professionals"], ["procedures", "catalog"]]) client.setQueryData(key, { data: [] });

    await save(user);

    expect(await screen.findByText("Usuário atualizado com sucesso.")).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
    for (const key of [["users"], ["professionals"], ["procedures", "catalog"]]) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }
  });
});
