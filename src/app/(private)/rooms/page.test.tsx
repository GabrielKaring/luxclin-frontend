import { screen } from "@testing-library/react";
import { currentUser } from "../../../../tests/support/factories";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import RoomsRoute from "./page";

const requireSession = jest.fn();
jest.mock("../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const EMPTY = { data: [], meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 } };

async function renderRoute(permissions: string[] = []) {
  const calls = mockFetch([
    { path: "/api/proxy/api/v1/rooms?", body: EMPTY },
    { path: "/api/proxy/api/v1/equipment?", body: EMPTY },
  ]);
  renderWithProviders(await RoomsRoute(), { permissions });
  return calls;
}

beforeEach(() => requireSession.mockReset());

describe("rota de salas e equipamentos", () => {
  it("sem resources.manage, mesmo com settings.manage-services, mostra o título e o acesso negado sem chamar a API nem oferecer cadastro", async () => {
    requireSession.mockResolvedValue({
      status: "ok",
      user: currentUser({ permissions: ["settings.manage-services"] }),
    });

    const calls = await renderRoute(["settings.manage-services"]);

    expect(screen.getByRole("heading", { level: 1, name: "Salas e equipamentos" })).toBeInTheDocument();
    expect(screen.getByText("Sem permissão de acesso")).toBeInTheDocument();
    expect(screen.getByText(/não tem acesso às salas e aos equipamentos da clínica/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nova sala" })).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("com resources.manage mostra a gestão de salas", async () => {
    requireSession.mockResolvedValue({ status: "ok", user: currentUser({ permissions: ["resources.manage"] }) });

    await renderRoute(["resources.manage"]);

    expect(await screen.findByRole("button", { name: "Nova sala" })).toBeInTheDocument();
    expect(screen.queryByText("Sem permissão de acesso")).not.toBeInTheDocument();
  });

  it.each([
    ["forbidden", "Não conseguimos confirmar seu acesso"],
    ["unavailable", "Não foi possível carregar seu acesso"],
  ])("sessão %s mostra o título e o aviso próprio, sem chamar a API", async (status, notice) => {
    requireSession.mockResolvedValue({ status });

    const calls = await renderRoute(["resources.manage"]);

    expect(screen.getByRole("heading", { level: 1, name: "Salas e equipamentos" })).toBeInTheDocument();
    expect(screen.getByText(notice)).toBeInTheDocument();
    expect(screen.queryByText("Sem permissão de acesso")).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });
});
