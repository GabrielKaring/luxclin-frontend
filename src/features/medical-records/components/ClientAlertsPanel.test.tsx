import { screen } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClientAlertsPanel } from "./ClientAlertsPanel";

describe("ClientAlertsPanel", () => {
  it("quebra o cabeçalho em linhas abaixo do desktop largo e o mantém em uma linha a partir dele", () => {
    mockFetch([]);
    renderWithProviders(<ClientAlertsPanel patientId="p1" />, { permissions: ["patients.edit"] });

    const header = screen.getByRole("heading", { name: "Alertas e contraindicações" }).parentElement;
    expect(header).toHaveClass("flex-wrap", "xl:flex-nowrap");
  });
});
