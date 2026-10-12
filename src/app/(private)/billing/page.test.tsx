import { screen } from "@testing-library/react";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import type { ClinicBilling } from "@/shared/types/billing";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import SubscriptionPage from "./page";

// Dublê da leitura do /me no servidor: devolve o resultado já mapeado. O real lê o cookie e redireciona a
// sessão não identificada para o login, o que esta página nunca recebe.
const requireSession = jest.fn();
jest.mock("../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

const SUBSCRIPTION = "/api/proxy/api/v1/billing/subscription";

function signedIn(billing: ClinicBilling | null) {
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
    plan: null,
    billing,
  };
  requireSession.mockResolvedValue({ status: "ok", user });
}

async function renderPage() {
  const calls = mockFetch([{ path: SUBSCRIPTION, body: { data: null } }]);
  renderWithProviders(await SubscriptionPage());
  return calls;
}

function billingCalls(calls: { url: string }[]) {
  return calls.filter((call) => call.url.includes("/billing/"));
}

beforeEach(() => requireSession.mockReset());

describe("página Minha assinatura", () => {
  it.each([
    { status: "forbidden", heading: "Não conseguimos confirmar seu acesso" },
    { status: "unavailable", heading: "Não foi possível carregar seu acesso" },
  ])("mostra o aviso de acesso quando a sessão volta $status, sem consultar a cobrança", async ({ status, heading }) => {
    requireSession.mockResolvedValue({ status });

    const calls = await renderPage();

    expect(await screen.findByText(heading)).toBeInTheDocument();
    expect(billingCalls(calls)).toEqual([]);
  });

  it.each([
    { who: "quem não gerencia", billing: { canManage: false, contactName: "Maria Souza" }, line: "Fale com Maria Souza para gerenciar a assinatura." },
    { who: "o usuário sem bloco de cobrança", billing: null, line: "Fale com o responsável pela clínica para gerenciar a assinatura." },
  ])("mostra só o contato a $who, sem consultar a assinatura", async ({ billing, line }) => {
    signedIn(billing);

    const calls = await renderPage();

    expect(await screen.findByText(line)).toBeInTheDocument();
    expect(billingCalls(calls)).toEqual([]);
  });

  it("consulta e mostra a assinatura a quem gerencia a cobrança", async () => {
    signedIn({ canManage: true, contactName: "Ana" });

    const calls = await renderPage();

    expect(await screen.findByText("Sua clínica ainda não tem assinatura")).toBeInTheDocument();
    expect(billingCalls(calls)).toEqual([{ method: "GET", url: SUBSCRIPTION }]);
  });
});
