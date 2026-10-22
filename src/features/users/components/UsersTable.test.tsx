import { screen, within } from "@testing-library/react";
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
    pending_activation: false,
    email_verified_at: null,
    created_at: "2026-10-01T10:00:00Z",
  };
}

const ME = staff("u1", "Gabriel", "owner");
const COLLEAGUE = staff("u2", "Bia", "receptionist");

function renderUsers(permissions: string[]) {
  mockFetch([
    { path: "/api/proxy/api/v1/me", body: { data: ME } },
    {
      path: "/api/proxy/api/v1/users",
      body: { data: [ME, COLLEAGUE], meta: { current_page: 1, last_page: 1, per_page: 15, total: 2 } },
    },
  ]);
  renderWithProviders(<UsersTable />, { permissions });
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

  it("trunca o e-mail e deixa o endereço inteiro no title", async () => {
    renderUsers([]);

    const email = within(await colleagueCard()).getByText("u2@clinica.com");

    expect(email).toHaveClass("truncate");
    expect(email).toHaveAttribute("title", "u2@clinica.com");
  });

  it("com users.manage edita o colega pelo card e trava a própria desativação com o motivo", async () => {
    const user = userEvent.setup();
    renderUsers(["users.manage"]);

    const card = await colleagueCard();
    expect(await within(card).findByRole("switch", { name: "Usuário ativo: Bia" })).toBeEnabled();

    const cards = screen.getByRole("list", { name: "Usuários da clínica" });
    const ownCard = within(cards).getByText("Gabriel").closest("li") as HTMLElement;
    expect(within(ownCard).getByRole("switch", { name: "Usuário ativo: Gabriel" })).toBeDisabled();
    expect(ownCard).toHaveTextContent("Você não pode desativar a si mesmo.");

    await user.click(within(card).getByRole("button", { name: "Editar Bia" }));
    expect(await screen.findByRole("dialog", { name: "Editar usuário" })).toBeInTheDocument();
  });
});
