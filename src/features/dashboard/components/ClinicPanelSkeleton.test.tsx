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

  it.each([
    [["appointments.view-all"], 2],
    [["financial.view-reports", "appointments.view-all"], 5],
  ])("com as permissões %j reserva %i cards em Outros indicadores, incluindo os de faltas no mês e de conflitos evitados", (permissions, cards) => {
    renderWithProviders(<ClinicPanelSkeleton usesCommission />, { permissions });

    const moreGrid = screen.getByText("Outros indicadores").nextElementSibling;
    expect(moreGrid?.children).toHaveLength(cards);
  });
});
