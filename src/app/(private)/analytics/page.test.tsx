import { screen } from "@testing-library/react";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import type { ClinicBilling } from "@/shared/types/billing";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import PrivateLayout from "../layout";
import AnalyticsPage from "./page";

const requireSession = jest.fn();
jest.mock("../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

jest.mock("../../../features/auth/actions", () => ({ signOutAction: jest.fn() }));

jest.mock("next/navigation", () => ({
  usePathname: () => "/analytics",
  redirect: jest.fn(),
}));

function signedIn(billing: ClinicBilling) {
  const user: CurrentUser = {
    id: "u1",
    name: "Emiliano",
    email: "emiliano@clinica.com",
    roles: ["owner"],
    permissions: [],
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
    billing,
  };
  requireSession.mockResolvedValue({ status: "ok", user });
}

async function renderAnalytics() {
  mockFetch([]);
  const page = await AnalyticsPage({ searchParams: Promise.resolve({}) });
  renderWithProviders(await PrivateLayout({ children: page }));
}

beforeEach(() => requireSession.mockReset());

describe("página de recomendações", () => {
  it("na clínica sem o módulo de recomendações mostra ao owner o plano Premium e o link para os planos, não o acesso negado", async () => {
    signedIn({ canManage: true, contactName: "Emiliano" });

    await renderAnalytics();

    expect(await screen.findByText("Disponível no plano Premium")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver planos" })).toHaveAttribute("href", "/billing/plans");
    expect(screen.queryByText("Você não tem acesso a esta área.")).not.toBeInTheDocument();
  });
});
