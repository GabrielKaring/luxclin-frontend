import { screen } from "@testing-library/react";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import DashboardPage from "./page";

const requireSession = jest.fn();
jest.mock("../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

const MONTH = { period: "2026-10", procedures_completed: 17, comparison: null };
const TODAY = { date: "2026-10-27", total: 4, by_status: {}, comparison: null, occupancy: null, revenue: null };

function signedIn(permissions: string[]) {
  const user: CurrentUser = {
    id: "u1",
    name: "Ana",
    email: "ana@clinica.com",
    roles: [],
    permissions,
    usesCommission: false,
    onboardingCompleted: true,
    onboardingStep: "completed",
    clinicDocument: null,
    clinicTimezone: "America/Sao_Paulo",
    setupTourCompletedAt: "2026-10-08T14:03:12.000000Z",
    access: null,
    plan: {
      code: "essencial",
      interval: null,
      source: null,
      modules: [],
      founder: false,
      scheduledChange: null,
      recommended: null,
    },
    billing: { canManage: false, contactName: "Emiliano" },
  };
  requireSession.mockResolvedValue({ status: "ok", user });
}

async function renderDashboard(permissions: string[]) {
  signedIn(permissions);
  const calls = mockFetch([
    { path: "/api/proxy/api/v1/dashboard/professional", body: { data: { today: TODAY, upcoming: [], month: MONTH } } },
    { path: "/api/proxy/api/v1/dashboard/activity", body: { data: [] } },
    { path: "/api/proxy/api/v1/dashboard", body: { data: { today: TODAY, month: MONTH, inactive_resources: [] } } },
    { path: "/api/proxy/api/v1/appointments?", body: { data: [] } },
  ]);
  renderWithProviders(await DashboardPage(), { permissions });
  return calls;
}

beforeEach(() => requireSession.mockReset());

describe("página inicial", () => {
  it("mostra Meu dia a quem vê só os próprios agendamentos, sem os indicadores da clínica", async () => {
    await renderDashboard(["appointments.view-own"]);

    expect(await screen.findByText("Nenhum atendimento seu hoje.")).toBeInTheDocument();
    expect(screen.queryByText("Agendamentos hoje")).not.toBeInTheDocument();
  });

  it("pede ao Meu dia só os agendamentos do usuário logado, mesmo quando ele pode ver a agenda inteira", async () => {
    const calls = await renderDashboard(["appointments.view-own", "appointments.view-all"]);

    expect(await screen.findByText("Nenhum atendimento seu hoje.")).toBeInTheDocument();
    const agendaUrls = calls.filter(({ url }) => url.includes("/api/proxy/api/v1/appointments?")).map(({ url }) => url);
    expect(agendaUrls.length).toBeGreaterThan(0);
    expect(agendaUrls.every((url) => new URL(url, "http://localhost").searchParams.get("professional_id") === "u1")).toBe(true);
  });

  it("mantém o painel da clínica a quem vê o dashboard, mesmo com acesso aos próprios agendamentos", async () => {
    await renderDashboard(["dashboard.view", "appointments.view-own"]);

    expect(await screen.findByText("Agendamentos hoje")).toBeInTheDocument();
    expect(screen.queryByText("Nenhum atendimento seu hoje.")).not.toBeInTheDocument();
  });
});
