import { screen } from "@testing-library/react";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClinicPanel } from "./ClinicPanel";

describe("ClinicPanel", () => {
  it("na clínica bloqueada mostra o bloqueio com o caminho da assinatura no lugar dos indicadores", async () => {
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
    expect(screen.getByRole("link", { name: "Ver assinatura" })).toHaveAttribute("href", "/billing");
    expect(screen.queryByText("Não foi possível carregar os indicadores da clínica")).not.toBeInTheDocument();
  });
});
