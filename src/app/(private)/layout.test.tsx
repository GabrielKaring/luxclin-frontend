import { screen, waitFor, within } from "@testing-library/react";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import { normalizeClinicAccess, normalizeClinicBilling } from "@/shared/lib/billing/normalize";
import { mockFetch } from "../../../tests/support/fetch";
import { renderWithProviders } from "../../../tests/support/render";
import PrivateLayout from "./layout";

const requireSession = jest.fn();
jest.mock("../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

jest.mock("../../features/auth/actions", () => ({ signOutAction: jest.fn() }));

jest.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  redirect: jest.fn(),
}));

function ownerWithTrialExpired(): CurrentUser {
  return {
    id: "u1",
    name: "Mauro",
    email: "mauro@clinica.com",
    roles: ["owner"],
    permissions: [],
    usesCommission: false,
    onboardingCompleted: true,
    onboardingStep: "completed",
    clinicDocument: null,
    clinicTimezone: "America/Sao_Paulo",
    setupTourCompletedAt: "2026-10-08T14:03:12.000000Z",
    access: normalizeClinicAccess({
      status: "trial_expired",
      trial_ends_at: "2026-10-12T01:00:00.000000Z",
      deletion_at: "2027-01-10T01:00:00.000000Z",
      current_period_end: null,
      grace_ends_at: null,
      blocked_at: null,
    }),
    plan: null,
    billing: normalizeClinicBilling({ can_manage: true, contact_name: "Mauro Adriano Aragão" }),
  };
}

describe("shell privado", () => {
  it("mostra acima da página o aviso de acesso da clínica, com as datas no fuso da clínica e o caminho para assinar", async () => {
    requireSession.mockResolvedValue({ status: "ok", user: ownerWithTrialExpired() });
    mockFetch([]);

    renderWithProviders(await PrivateLayout({ children: <p>Conteúdo da página</p> }));

    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent("dados eliminados em 09/01/2027");
    const subscribe = screen.getByRole("link", { name: "Assinar" });
    expect(subscribe).toHaveAttribute("href", "/billing/plans");
    expect(notice).not.toContainElement(subscribe);
    expect(screen.getByText("Conteúdo da página")).toBeInTheDocument();
  });

  it("no celular, o tour aberto no primeiro acesso abre a gaveta do menu e destaca nela o item do passo", async () => {
    Element.prototype.scrollIntoView = jest.fn();
    const user = { ...ownerWithTrialExpired(), permissions: ["patients.view"], setupTourCompletedAt: null };
    requireSession.mockResolvedValue({ status: "ok", user });
    mockFetch([]);

    renderWithProviders(await PrivateLayout({ children: <p>Conteúdo da página</p> }));
    screen.getByRole("complementary").style.display = "none";

    const drawer = await screen.findByRole("dialog", { name: "Menu" });
    await waitFor(() =>
      expect(within(drawer).getByRole("link", { name: /Configurações/ })).toHaveClass("driver-active-element"),
    );
  });
});
