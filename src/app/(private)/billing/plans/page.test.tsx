import { screen, within } from "@testing-library/react";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import type { ClinicBilling, ClinicPlan } from "@/shared/types/billing";
import { mockFetch } from "../../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../../tests/support/render";
import PlansPage from "./page";

// Dublê da leitura do /me no servidor: devolve o resultado já mapeado. O real lê o cookie e redireciona a
// sessão não identificada para o login, o que esta página nunca recebe.
const requireSession = jest.fn();
jest.mock("../../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

const PLANS_ROUTE = {
  path: "/api/proxy/api/v1/billing/plans",
  body: {
    data: [
      {
        code: "essencial",
        name: "Essencial",
        modules: [],
        recommended: false,
        prices: [{ interval: "monthly", amount_cents: 14700 }],
      },
      {
        code: "profissional",
        name: "Profissional",
        modules: ["financial", "client_portal"],
        recommended: false,
        prices: [{ interval: "monthly", amount_cents: 24700 }],
      },
    ],
  },
};

const ESSENCIAL_PLAN: ClinicPlan = {
  code: "essencial",
  interval: null,
  source: null,
  modules: [],
  founder: false,
  scheduledChange: null,
  recommended: null,
};

function signedIn(billing: ClinicBilling | null, plan: ClinicPlan | null = ESSENCIAL_PLAN) {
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
    access: null,
    plan,
    billing,
  };
  requireSession.mockResolvedValue({ status: "ok", user });
}

async function renderPage() {
  const calls = mockFetch([PLANS_ROUTE]);
  renderWithProviders(await PlansPage());
  return calls;
}

function billingCalls(calls: { url: string }[]) {
  return calls.filter((call) => call.url.includes("/billing/"));
}

beforeEach(() => requireSession.mockReset());

describe("página de planos", () => {
  it.each([
    { status: "forbidden", heading: "Não conseguimos confirmar seu acesso" },
    { status: "unavailable", heading: "Não foi possível carregar seu acesso" },
  ])("mostra o aviso de acesso quando a sessão volta $status", async ({ status, heading }) => {
    requireSession.mockResolvedValue({ status });

    const calls = await renderPage();

    expect(await screen.findByText(heading)).toBeInTheDocument();
    expect(billingCalls(calls)).toEqual([]);
  });

  it.each([
    { who: "quem não gerencia", billing: { canManage: false, contactName: "Dona Ativa" }, line: "Fale com Dona Ativa para assinar." },
    {
      who: "quem não gerencia numa clínica sem responsável ativo",
      billing: { canManage: false, contactName: null },
      line: "Fale com o responsável pela clínica para assinar.",
    },
    { who: "o usuário sem bloco de cobrança", billing: null, line: "Fale com o responsável pela clínica para assinar." },
  ])("mostra só o contato a $who, sem planos e sem chamar a cobrança", async ({ billing, line }) => {
    signedIn(billing);

    const calls = await renderPage();

    expect(await screen.findByText(line)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Assinar" })).not.toBeInTheDocument();
    expect(billingCalls(calls)).toEqual([]);
  });

  it("mostra os planos a quem gerencia, com o plano do /me marcado como atual", async () => {
    signedIn({ canManage: true, contactName: "Ana" });

    await renderPage();

    const essencial = await screen.findByRole("article", { name: /Essencial/ });
    const profissional = screen.getByRole("article", { name: /Profissional/ });
    expect(within(essencial).getByText("Plano atual")).toBeInTheDocument();
    expect(within(profissional).queryByText("Plano atual")).not.toBeInTheDocument();
  });
});
