import { screen } from "@testing-library/react";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import type { ClinicBilling } from "@/shared/types/billing";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import SettingsPage from "./page";

// Dublê da leitura do /me no servidor: devolve o resultado já mapeado. O real lê o cookie e redireciona a
// sessão não identificada para o login, o que esta página nunca recebe.
const requireSession = jest.fn();
jest.mock("../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

// Dublê da navegação: a URL pede sempre a seção de assinatura; o roteador não navega, só registra.
const router = { replace: jest.fn(), refresh: jest.fn(), push: jest.fn() };
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams("section=subscription"),
}));

function signedIn(billing: ClinicBilling) {
  const user: CurrentUser = {
    name: "Ana",
    email: "ana@clinica.com",
    roles: [],
    permissions: [],
    usesCommission: false,
    onboardingCompleted: true,
    onboardingStep: "completed",
    clinicDocument: null,
    clinicTimezone: "America/Sao_Paulo",
    setupTourCompletedAt: null,
    access: {
      status: "past_due",
      trialEndsAt: null,
      deletionAt: null,
      currentPeriodEnd: null,
      graceEndsAt: null,
      blockedAt: null,
    },
    plan: {
      code: "profissional",
      interval: "annual",
      source: "gateway",
      modules: ["financial", "client_portal"],
      founder: false,
      scheduledChange: null,
      recommended: null,
    },
    billing,
  };
  requireSession.mockResolvedValue({ status: "ok", user });
}

async function renderPage() {
  const calls = mockFetch([]);
  renderWithProviders(await SettingsPage());
  return calls;
}

function billingCalls(calls: { url: string }[]) {
  return calls.filter((call) => call.url.includes("/billing/"));
}

function detail(term: string) {
  return screen.getByText(term, { selector: "dt" }).nextElementSibling?.textContent;
}

beforeEach(() => requireSession.mockReset());

describe("Configurações, seção Assinatura", () => {
  it("mostra a quem gerencia o plano, o ciclo e a situação do /me, com o caminho para a assinatura, sem consultar a cobrança", async () => {
    signedIn({ canManage: true, contactName: "Ana" });

    const calls = await renderPage();

    expect(await screen.findByRole("button", { name: "Assinatura" })).toHaveAttribute("aria-current", "page");
    expect(detail("Plano")).toContain("Profissional");
    expect(detail("Plano")).toContain("Anual");
    expect(detail("Situação")).toBe("Pagamento pendente");
    expect(screen.getByRole("link", { name: "Gerenciar assinatura" })).toHaveAttribute("href", "/billing");
    expect(billingCalls(calls)).toEqual([]);
  });

  it("não oferece a seção a quem não gerencia, mesmo pedida na URL", async () => {
    signedIn({ canManage: false, contactName: "Maria Souza" });

    await renderPage();

    expect(await screen.findByText("Sessões ativas")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Assinatura" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Gerenciar assinatura" })).not.toBeInTheDocument();
  });
});
