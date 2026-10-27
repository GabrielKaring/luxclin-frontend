import { screen, waitFor, within } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ManagerCharts } from "./ManagerCharts";
import "@/shared/ui/charts/DailyRevenueChart";
import "./ProcedureRevenueChart";
import "./RevenueCompositionChart";
import "./ProfessionalRevenueChart";

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "financial",
  required_plan: "profissional",
};

describe("ManagerCharts", () => {
  it("com os relatórios fora do plano os gráficos saem da tela sem falha de carregamento", async () => {
    const calls = mockFetch([
      { path: "/api/proxy/api/v1/financial/revenue-daily", status: 403, body: PLAN_UPGRADE_BODY },
      { path: "/api/proxy/api/v1/financial/revenue-by-procedure", status: 403, body: PLAN_UPGRADE_BODY },
      { path: "/api/proxy/api/v1/financial/revenue-by-professional", status: 403, body: PLAN_UPGRADE_BODY },
    ]);

    const { container } = renderWithProviders(<ManagerCharts period="2026-10" professionalId="" />);

    await waitFor(() => {
      const urls = calls.map((call) => call.url).join(" ");
      expect(urls).toContain("revenue-daily");
      expect(urls).toContain("revenue-by-professional");
    });
    await waitFor(() => expect(container.firstChild).toBeEmptyDOMElement());
    expect(screen.queryByText(/Não foi possível/)).not.toBeInTheDocument();
  });

  it("carregando, cada gráfico anuncia o carregamento pelo próprio título", async () => {
    globalThis.fetch = jest.fn(() => new Promise<Response>(() => {})) as typeof fetch;

    renderWithProviders(<ManagerCharts period="2026-10" professionalId="" />);

    const composition = await screen.findByRole("region", { name: "Composição da receita" });
    const split = await screen.findByRole("region", { name: "Repartição por profissional" });

    expect(within(composition).getByRole("status")).toHaveTextContent(
      "Carregando o gráfico de composição da receita",
    );
    expect(within(split).getByRole("status")).toHaveTextContent(
      "Carregando o gráfico de repartição por profissional",
    );
  });
});
