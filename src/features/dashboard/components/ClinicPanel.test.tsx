import { screen, waitFor } from "@testing-library/react";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClinicPanel } from "./ClinicPanel";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

describe("ClinicPanel", () => {
  it("na clínica bloqueada mostra o bloqueio com o caminho para reativar no lugar dos indicadores", async () => {
    mockFetch([
      {
        path: "/api/proxy/api/v1/dashboard",
        status: 403,
        body: {
          error: true,
          code: "CLINIC_ACCESS_BLOCKED",
          message:
            "O acesso da clínica está bloqueado até a assinatura ser regularizada. Os dados seguem guardados e podem ser exportados.",
          status: "blocked",
        },
      },
    ]);

    renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: true, contactName: "Emiliano Lucio Sales Neto" }}>
        <ClinicPanel greeting="Bom dia, Emiliano" today="Terça, 13 de outubro" usesCommission={false} />
      </ClinicBillingProvider>,
      { permissions: ["financial.view-reports", "appointments.view-all"] },
    );

    expect(await screen.findByText("O acesso da clínica está bloqueado")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
    expect(screen.queryByText("Não foi possível carregar os indicadores da clínica")).not.toBeInTheDocument();
  });

  it("com as leituras do financeiro, da agenda e da atividade fora do plano mostra os indicadores e omite essas seções sem falha", async () => {
    const planUpgrade = {
      status: 403,
      body: {
        error: true,
        code: "PLAN_UPGRADE_REQUIRED",
        message: "Este recurso não faz parte do plano atual da clínica.",
        module: "financial",
        required_plan: "profissional",
      },
    };
    const calls = mockFetch([
      { path: "/api/proxy/api/v1/dashboard/activity", ...planUpgrade },
      { path: "/api/proxy/api/v1/financial/summary", ...planUpgrade },
      { path: "/api/proxy/api/v1/financial/revenue-daily", ...planUpgrade },
      { path: "/api/proxy/api/v1/appointments?", ...planUpgrade },
      {
        path: "/api/proxy/api/v1/dashboard",
        body: {
          data: {
            today: {
              date: "2026-10-13",
              total: 5,
              by_status: { pending: 2, confirmed: 3 },
              comparison: null,
              occupancy: null,
              revenue: null,
            },
            month: { period: "2026-10", procedures_completed: 40, comparison: null },
            inactive_resources: [],
          },
        },
      },
    ]);

    const { client } = renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: true, contactName: "Emiliano Lucio Sales Neto" }}>
        <ClinicPanel greeting="Bom dia, Emiliano" today="Terça, 13 de outubro" usesCommission={false} />
      </ClinicBillingProvider>,
      { permissions: ["financial.view-reports", "appointments.view-all"] },
    );

    expect(await screen.findByText("Agendamentos hoje")).toBeInTheDocument();
    await waitFor(() => {
      const urls = calls.map((call) => call.url).join(" ");
      expect(urls).toContain("dashboard/activity");
      expect(urls).toContain("financial/summary");
      expect(urls).toContain("v1/appointments?");
    });
    await waitFor(() => expect(client.isFetching()).toBe(0));

    expect(screen.queryByText(/Não foi possível/)).not.toBeInTheDocument();
    expect(screen.queryByText("Faturamento mensal")).not.toBeInTheDocument();
    expect(screen.queryByText("Faturamento por dia")).not.toBeInTheDocument();
  });
});
