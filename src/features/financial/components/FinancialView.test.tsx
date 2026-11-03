import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { type FakeRoute, holdRequests, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { FinancialView } from "./FinancialView";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/financial",
}));

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "financial",
  required_plan: "profissional",
};

const FORBIDDEN_BODY = { error: true, code: "FORBIDDEN", message: "Acesso negado." };

const MODULE_DENIED = "Você não tem acesso ao módulo financeiro";

function renderFinancial(commissionsBody: unknown) {
  mockFetch([{ path: "/api/proxy/api/v1/commissions?", status: 403, body: commissionsBody }]);

  renderWithProviders(
    <ClinicBillingProvider billing={{ canManage: true, contactName: "Emiliano Lucio Sales Neto" }}>
      <FinancialView usesCommission={false} />
    </ClinicBillingProvider>,
  );
}

describe("FinancialView", () => {
  it("na clínica sem o módulo financeiro mostra só o plano exigido, sem acesso negado nem falha de carregamento", async () => {
    renderFinancial(PLAN_UPGRADE_BODY);

    expect(await screen.findByText("Disponível no plano Profissional")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver planos" })).toHaveAttribute("href", "/billing/plans");
    expect(screen.queryByText(MODULE_DENIED)).not.toBeInTheDocument();
    expect(screen.queryByText(/Não foi possível/)).not.toBeInTheDocument();
  });

  it("sem a permissão do financeiro continua mostrando acesso negado ao módulo", async () => {
    renderFinancial(FORBIDDEN_BODY);

    expect(await screen.findByText(MODULE_DENIED)).toBeInTheDocument();
    expect(screen.queryByText(/Disponível no plano/)).not.toBeInTheDocument();
  });
});

describe("FinancialView, cargas do painel de comissões", () => {
  const MANAGER = ["financial.view-reports", "professionals.view"];
  const SERVER_ERROR = { status: 500, body: { error: true, code: "SERVER_ERROR", message: "Erro interno." } };
  const BIA = { id: "p1", name: "Dra. Bia" };
  const COMMISSIONS = {
    data: [],
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: 0,
      period: "2026-10",
      total_amount: 250,
      commissions_count: 3,
      period_status: "open",
      paid_at: null,
    },
  };
  const SUMMARY = {
    data: {
      period: "2026-10",
      gross_revenue: 1500,
      total_commissions: 250,
      paid_commissions: 0,
      open_commissions: 250,
      net_profit: 1250,
    },
  };

  function renderPanel(initialProfessionalId?: string) {
    renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: true, contactName: "Emiliano Lucio Sales Neto" }}>
        <FinancialView usesCommission initialProfessionalId={initialProfessionalId} />
      </ClinicBillingProvider>,
      { permissions: MANAGER },
    );
  }

  function card(label: string) {
    return screen.getByText(label).parentElement as HTMLElement;
  }

  it("enquanto carrega, os cartões dos resumos e o filtro de profissional mostram carregamento, não o traço", async () => {
    mockFetch([]);
    holdRequests("GET");

    renderPanel();

    expect(await screen.findByText("Total de comissões")).toBeInTheDocument();
    for (const label of ["Faturamento bruto", "Comissão média", "Total de comissões", "Estado do período"]) {
      expect(within(card(label)).getByText("Carregando")).toBeInTheDocument();
    }
    expect(screen.queryByText("—")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Filtrar por profissional" })).toHaveTextContent(
      "Carregando profissionais...",
    );
  });

  it("o resumo da clínica que falha no servidor oferece tentar de novo e mostra os valores quando volta", async () => {
    const summary: FakeRoute = { path: "/api/v1/financial/summary?", ...SERVER_ERROR };
    mockFetch([
      summary,
      { path: "/api/v1/commissions?", body: COMMISSIONS },
      { path: "/api/v1/professionals", body: { data: [BIA] } },
    ]);
    renderPanel();

    const failed = await screen.findByText("Não foi possível carregar o resumo da clínica", undefined, { timeout: 3_000 });
    Object.assign(summary, { status: 200, body: SUMMARY });
    await userEvent.click(within(failed.parentElement as HTMLElement).getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByText(/1\.500,00/)).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível carregar o resumo da clínica")).not.toBeInTheDocument();
  });

  it("filtrado por profissional, com os totais da clínica em erro, mostra o estado do período indisponível e mantém os totais dele", async () => {
    mockFetch([
      { path: "/api/v1/financial/summary?", body: SUMMARY },
      { path: `professional_id=${BIA.id}`, body: COMMISSIONS },
      { path: "/api/v1/commissions?", ...SERVER_ERROR },
      { path: "/api/v1/professionals", body: { data: [BIA] } },
    ]);
    renderPanel(BIA.id);

    await screen.findByText("Total de comissões");
    expect(await within(card("Estado do período")).findByText("Indisponível", undefined, { timeout: 3_000 })).toBeInTheDocument();
    expect(within(card("Atendimentos com comissão")).getByText("3")).toBeInTheDocument();
  });

  it("se os profissionais não carregam, o filtro dá lugar ao erro com tentar de novo e volta quando a lista chega", async () => {
    const professionals: FakeRoute = { path: "/api/v1/professionals", ...SERVER_ERROR };
    mockFetch([
      { path: "/api/v1/financial/summary?", body: SUMMARY },
      { path: "/api/v1/commissions?", body: COMMISSIONS },
      professionals,
    ]);
    renderPanel();

    const alert = await screen.findByRole("alert", undefined, { timeout: 3_000 });
    expect(alert).toHaveTextContent("Erro ao carregar os profissionais.");
    expect(screen.queryByRole("combobox", { name: "Filtrar por profissional" })).not.toBeInTheDocument();

    Object.assign(professionals, { status: 200, body: { data: [BIA] } });
    await userEvent.click(within(alert.parentElement as HTMLElement).getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByRole("combobox", { name: "Filtrar por profissional" })).toBeInTheDocument();
    expect(screen.queryByText("Erro ao carregar os profissionais.")).not.toBeInTheDocument();
  });
});
