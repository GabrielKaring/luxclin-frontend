import { isInaccessible, screen } from "@testing-library/react";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClinicPanelSkeleton } from "./ClinicPanelSkeleton";

describe("ClinicPanelSkeleton", () => {
  it("com o relatório financeiro anuncia só o carregamento, sem expor o título de Outros indicadores ao leitor de tela", () => {
    renderWithProviders(<ClinicPanelSkeleton usesCommission />, {
      permissions: ["financial.view-reports", "appointments.view-all"],
    });

    expect(isInaccessible(screen.getByText("Carregando indicadores"))).toBe(false);
    expect(isInaccessible(screen.getByText("Outros indicadores"))).toBe(true);
  });
});
