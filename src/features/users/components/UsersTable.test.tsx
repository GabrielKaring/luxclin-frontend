import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { User } from "@/shared/types/user";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { UsersTable } from "./UsersTable";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

function staff(id: string, name: string, role: string): User {
  return {
    id,
    name,
    email: `${id}@clinica.com`,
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

const ME = staff("u1", "Gabriel", "owner");
const COLLEAGUE = staff("u2", "Bia", "receptionist");

function renderUsers(permissions: string[], { me = ME, others = [COLLEAGUE] }: { me?: User; others?: User[] } = {}) {
  const users = [me, ...others];
  mockFetch([
    { path: "/api/proxy/api/v1/me", body: { data: me } },
    {
      path: "/api/proxy/api/v1/users",
      body: { data: users, meta: { current_page: 1, last_page: 1, per_page: 15, total: users.length } },
    },
  ]);
  renderWithProviders(<UsersTable />, { permissions });
}

async function rowOf(name: string) {
  const table = await screen.findByRole("table", { name: "Usuários da clínica" });
  return (await within(table).findByText(name)).closest("tr") as HTMLElement;
}

function putCalls(): unknown[] {
  return (globalThis.fetch as jest.Mock).mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "PUT");
}

async function colleagueCard() {
  const cards = await screen.findByRole("list", { name: "Usuários da clínica" });
  const name = await within(cards).findByText("Bia");
  return name.closest("li") as HTMLElement;
}

describe("UsersTable no card do celular", () => {
  it("sem users.manage mostra o usuário sem editar e com a chave de ativo travada", async () => {
    renderUsers([]);

    const card = await colleagueCard();

    expect(card).toHaveTextContent("Recepcionista");
    expect(within(card).queryByRole("button", { name: "Editar Bia" })).not.toBeInTheDocument();
    expect(within(card).getByRole("switch", { name: "Usuário ativo: Bia" })).toBeDisabled();
  });

  it("com users.manage edita o colega pelo card e trava a própria desativação com o motivo", async () => {
    const user = userEvent.setup();
    renderUsers(["users.manage"]);

    const card = await colleagueCard();
    expect(await within(card).findByRole("switch", { name: "Usuário ativo: Bia" })).toBeEnabled();

    const cards = screen.getByRole("list", { name: "Usuários da clínica" });
    const ownCard = within(cards).getByText("Gabriel").closest("li") as HTMLElement;
    expect(within(ownCard).getByRole("switch", { name: "Usuário ativo: Gabriel" })).toBeDisabled();
    expect(ownCard).toHaveTextContent("Você não pode editar nem desativar a si mesmo.");

    await user.click(within(card).getByRole("button", { name: "Editar Bia" }));
    expect(await screen.findByRole("dialog", { name: "Editar usuário" })).toBeInTheDocument();
  });
});

describe("UsersTable na tabela", () => {
  it("a chave de ativo de Profissional sem perfil abre a edição com o ativo já no estado pretendido e não salva sozinha", async () => {
    const user = userEvent.setup();
    renderUsers(["users.manage"], { others: [staff("u3", "Carla", "professional")] });

    const row = await rowOf("Carla");
    const toggle = await within(row).findByRole("switch", { name: "Usuário ativo: Carla" });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAccessibleDescription("Sem perfil profissional: a chave abre a edição para informar a função.");
    await user.click(toggle);

    const dialog = await screen.findByRole("dialog", { name: "Editar usuário" });
    expect(within(dialog).getByRole("checkbox", { name: "Usuário ativo" })).not.toBeChecked();
    expect(within(dialog).getByLabelText("Função *")).toBeInTheDocument();
    expect(putCalls()).toEqual([]);
  });

  it("quem não é owner não edita nem desativa um Proprietário e vê o motivo", async () => {
    renderUsers(["users.manage"], { me: staff("u1", "Gabriel", "admin"), others: [staff("u4", "Dona", "owner")] });

    const row = await rowOf("Dona");
    const edit = within(row).getByRole("button", { name: "Editar Dona" });

    await waitFor(() => expect(edit).toHaveAccessibleDescription("Só o proprietário pode alterar outro proprietário."));
    expect(edit).toBeDisabled();
    expect(within(row).getByRole("switch", { name: "Usuário ativo: Dona" })).toBeDisabled();
  });

  it("na própria linha, Editar e a chave de ativo ficam travados com o motivo como descrição dos dois", async () => {
    renderUsers(["users.manage"]);

    const row = await rowOf("Gabriel");
    const edit = within(row).getByRole("button", { name: "Editar Gabriel" });
    const toggle = within(row).getByRole("switch", { name: "Usuário ativo: Gabriel" });

    await waitFor(() => expect(edit).toHaveAccessibleDescription("Você não pode editar nem desativar a si mesmo."));
    expect(toggle).toHaveAccessibleDescription("Você não pode editar nem desativar a si mesmo.");
    expect(edit).toBeDisabled();
    expect(toggle).toBeDisabled();
  });
});
