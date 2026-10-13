import { screen } from "@testing-library/react";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { mockFetch } from "../../../../tests/support/fetch";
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
