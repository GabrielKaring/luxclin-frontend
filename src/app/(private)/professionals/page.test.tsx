import { screen } from "@testing-library/react";
import { currentUser } from "../../../../tests/support/factories";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import ProfessionalsRoute from "./page";

const requireSession = jest.fn();
jest.mock("../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

async function renderRoute(permissions: string[]) {
  requireSession.mockResolvedValue({ status: "ok", user: currentUser({ permissions }) });
  const calls = mockFetch([{ path: "/api/proxy/api/v1/professionals", body: { data: [] } }]);
  renderWithProviders(await ProfessionalsRoute(), { permissions });
  return calls;
}

beforeEach(() => requireSession.mockReset());

describe("rota de profissionais", () => {
  it("sem professionals.view mostra o título e o acesso negado sem chamar a API", async () => {
    const calls = await renderRoute([]);

    expect(screen.getByRole("heading", { level: 1, name: "Profissionais" })).toBeInTheDocument();
    expect(screen.getByText("Sem permissão de acesso")).toBeInTheDocument();
    expect(screen.getByText(/não tem acesso à gestão de profissionais/)).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("com professionals.view mostra a equipe da clínica", async () => {
    await renderRoute(["professionals.view"]);

    expect(
      await screen.findByText("A clínica ainda não tem profissionais cadastrados"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Sem permissão de acesso")).not.toBeInTheDocument();
  });
});
