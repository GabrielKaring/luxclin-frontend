import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Toaster } from "sonner";
import type { User } from "@/shared/types/user";
import { type FakeRoute, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { CreateUserModal } from "./CreateUserModal";

const push = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/settings",
}));

const MANAGES_TEAM = ["users.manage", "settings.manage-team"];

function me(role: string): User {
  return {
    id: "u1",
    name: "Gabriel",
    email: "gabriel@clinica.com",
    clinic_id: "c1",
    roles: [role],
    permissions: [],
    is_active: true,
    is_professional: false,
    pending_activation: false,
    email_verified_at: null,
    created_at: "2026-10-01T10:00:00Z",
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
        { name: "owner", editable: false, permissions: ["appointments.view-own"] },
      ],
    },
  },
};

const CREATED: FakeRoute = {
  method: "POST",
  path: "/api/proxy/api/v1/users",
  status: 201,
  body: { data: me("professional") },
};

function validationError(details: Record<string, string[]>): FakeRoute {
  return {
    method: "POST",
    path: "/api/proxy/api/v1/users",
    status: 422,
    body: { error: true, code: "VALIDATION_ERROR", message: "Os dados fornecidos são inválidos.", details },
  };
}

function ModalUntilClosed({ onClose }: Readonly<{ onClose: () => void }>) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <CreateUserModal
      onClose={() => {
        onClose();
        setOpen(false);
      }}
    />
  );
}

function renderInvite({
  actorRole = "admin",
  permissions = MANAGES_TEAM,
  post,
}: { actorRole?: string; permissions?: string[]; post?: FakeRoute } = {}) {
  mockFetch([{ path: "/api/proxy/api/v1/me", body: { data: me(actorRole) } }, PROCEDURES, MATRIX, ...(post ? [post] : [])]);
  const onClose = jest.fn();
  const { client } = renderWithProviders(
    <>
      <ModalUntilClosed onClose={onClose} />
      <Toaster />
    </>,
    { permissions },
  );
  return { client, onClose };
}

function postBodies(): Record<string, unknown>[] {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "POST")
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

async function fillContact(user: ReturnType<typeof userEvent.setup>) {
  await type(user, "Nome", "Bia Souza");
  await type(user, "E-mail", "bia@clinica.com");
}

const ADJUSTABLE_FOOTER = "As permissões são do papel: ajustá-las vale para todos com este papel.";

const PROFILE_KEYS = ["job_title", "council_registration", "procedure_ids"];

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  push.mockClear();
});

describe("CreateUserModal no papel", () => {
  it("owner logado pode convidar Proprietário, cujo resumo não diz que as permissões são ajustáveis", async () => {
    const user = userEvent.setup();
    renderInvite({ actorRole: "owner" });

    const role = screen.getByRole("combobox", { name: "Papel" });

    expect(await within(role).findByRole("option", { name: "Proprietário" })).toBeInTheDocument();
    expect(role).toHaveValue("professional");
    expect(await screen.findByRole("heading", { name: "O que Profissional pode fazer nesta clínica" })).toBeInTheDocument();
    expect(await screen.findByText(ADJUSTABLE_FOOTER)).toBeInTheDocument();

    await user.selectOptions(role, "owner");

    expect(screen.getByRole("heading", { name: "O que Proprietário pode fazer nesta clínica" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Agenda" })).toHaveTextContent("Ver a própria agenda");
    expect(screen.queryByText(ADJUSTABLE_FOOTER)).not.toBeInTheDocument();
  });

  it("quem não é owner não vê Proprietário entre os papéis", async () => {
    const { client } = renderInvite({ actorRole: "admin" });

    await waitFor(() => expect(client.getQueryState(["me"])?.status).toBe("success"));

    expect(
      within(screen.getByRole("combobox", { name: "Papel" })).getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Administrador", "Profissional", "Recepcionista"]);
  });

  it("Recepcionista sem permissões na matriz mostra o resumo vazio e, no convite, sem o aviso de prontuário e comissão", async () => {
    const user = userEvent.setup();
    renderInvite();

    await user.selectOptions(screen.getByRole("combobox", { name: "Papel" }), "receptionist");

    expect(await screen.findByText("Este papel não tem permissões nesta clínica.")).toBeInTheDocument();
    expect(screen.queryByText(/A recepcionista que atende/)).not.toBeInTheDocument();
  });
});

describe("CreateUserModal nos campos de perfil", () => {
  it("Profissional sem função não envia o convite e pede a função", async () => {
    const user = userEvent.setup();
    renderInvite({ post: CREATED });

    await fillContact(user);
    await user.click(screen.getByRole("button", { name: "Enviar convite" }));

    expect(await within(fieldOf("Função *")).findByText("Função é obrigatória")).toBeInTheDocument();
    expect(postBodies()).toEqual([]);
  });

  it("Profissional envia função, registro e os procedimentos marcados", async () => {
    const user = userEvent.setup();
    renderInvite({ post: CREATED });

    await fillContact(user);
    await type(user, "Função *", "Esteticista");
    await type(user, "Registro profissional", "CRBM 123");
    await user.click(await screen.findByRole("checkbox", { name: "Peeling" }));
    await user.click(screen.getByRole("button", { name: "Enviar convite" }));

    await waitFor(() => expect(postBodies()).toHaveLength(1));
    expect(postBodies()[0]).toEqual(
      expect.objectContaining({
        name: "Bia Souza",
        email: "bia@clinica.com",
        role: "professional",
        job_title: "Esteticista",
        council_registration: "CRBM 123",
        procedure_ids: ["pr2"],
      }),
    );
  });

  it("trocar para Administrador esconde os campos de perfil e não os envia, mesmo já preenchidos", async () => {
    const user = userEvent.setup();
    renderInvite({ post: CREATED });

    await fillContact(user);
    await type(user, "Função *", "Esteticista");
    await user.click(await screen.findByRole("checkbox", { name: "Peeling" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Papel" }), "admin");

    expect(screen.queryByLabelText("Função *")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Registro profissional")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Procedimentos que realiza" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Enviar convite" }));

    await waitFor(() => expect(postBodies()).toHaveLength(1));
    expect(postBodies()[0]).toEqual(expect.objectContaining({ role: "admin" }));
    for (const key of [...PROFILE_KEYS, "is_professional"]) expect(postBodies()[0]).not.toHaveProperty(key);
  });

  it("Proprietário sem Também atende não mostra nem envia perfil", async () => {
    const user = userEvent.setup();
    renderInvite({ actorRole: "owner", post: CREATED });

    await fillContact(user);
    await user.selectOptions(screen.getByRole("combobox", { name: "Papel" }), await screen.findByRole("option", { name: "Proprietário" }));

    expect(screen.getByRole("checkbox", { name: "Também atende" })).not.toBeChecked();
    expect(screen.queryByLabelText("Função *")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Enviar convite" }));

    await waitFor(() => expect(postBodies()).toHaveLength(1));
    expect(postBodies()[0]).toEqual(expect.objectContaining({ role: "owner" }));
    expect(postBodies()[0].is_professional).not.toBe(true);
    for (const key of PROFILE_KEYS) expect(postBodies()[0]).not.toHaveProperty(key);
  });

  it("Proprietário com Também atende mostra os campos e envia is_professional com o perfil", async () => {
    const user = userEvent.setup();
    renderInvite({ actorRole: "owner", post: CREATED });

    await fillContact(user);
    await user.selectOptions(screen.getByRole("combobox", { name: "Papel" }), await screen.findByRole("option", { name: "Proprietário" }));
    await user.click(screen.getByRole("checkbox", { name: "Também atende" }));
    await type(user, "Função *", "Biomédica");
    await user.click(await screen.findByRole("checkbox", { name: "Limpeza de pele" }));
    await user.click(screen.getByRole("button", { name: "Enviar convite" }));

    await waitFor(() => expect(postBodies()).toHaveLength(1));
    expect(postBodies()[0]).toEqual(
      expect.objectContaining({
        role: "owner",
        is_professional: true,
        job_title: "Biomédica",
        council_registration: null,
        procedure_ids: ["pr1"],
      }),
    );
  });
});

describe("CreateUserModal na resposta do servidor", () => {
  it("422 em papel, função, registro e procedimento indexado aparece em cada campo, sem toast", async () => {
    const user = userEvent.setup();
    const { onClose } = renderInvite({
      post: validationError({
        role: ["O papel informado não pode ser atribuído."],
        job_title: ["A função é obrigatória."],
        council_registration: ["O registro é longo demais."],
        "procedure_ids.0": ["O procedimento selecionado é inválido."],
      }),
    });

    await fillContact(user);
    await type(user, "Função *", "Esteticista");
    await user.click(await screen.findByRole("checkbox", { name: "Peeling" }));
    await user.click(screen.getByRole("button", { name: "Enviar convite" }));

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

  it("422 em nome e e-mail vira um toast só e mantém o que foi digitado", async () => {
    const user = userEvent.setup();
    const { onClose } = renderInvite({
      post: validationError({
        name: ["O nome é inválido."],
        email: ["Este e-mail já está em uso."],
      }),
    });

    await fillContact(user);
    await type(user, "Função *", "Esteticista");
    await user.click(screen.getByRole("button", { name: "Enviar convite" }));

    await waitFor(() => expect(toastCount()).toBe(1));
    expect(screen.getByText(/O nome é inválido\.|Este e-mail já está em uso\./)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("E-mail")).toHaveValue("bia@clinica.com");
  });

  it("sucesso fecha, invalida usuários, profissionais e procedimentos e o toast leva a Permissões", async () => {
    const user = userEvent.setup();
    const { client, onClose } = renderInvite({ post: CREATED });
    client.setQueryData(["users"], { data: [] });
    client.setQueryData(["professionals"], []);
    client.setQueryData(["procedures", "catalog"], { data: [] });

    await fillContact(user);
    await type(user, "Função *", "Esteticista");
    await user.click(screen.getByRole("button", { name: "Enviar convite" }));

    expect(await screen.findByText("Convite enviado com sucesso.")).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
    for (const key of [["users"], ["professionals"], ["procedures", "catalog"]]) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }

    await user.click(screen.getByRole("button", { name: "Ajustar permissões" }));

    expect(push).toHaveBeenCalledWith("/settings?section=permissions");
  });
});
