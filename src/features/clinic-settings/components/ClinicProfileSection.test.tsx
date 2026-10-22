import { screen } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClinicProfileSection } from "./ClinicProfileSection";

describe("ClinicProfileSection", () => {
  it("quebra o cabeçalho em linhas abaixo do desktop e o mantém em uma linha a partir dele", () => {
    mockFetch([]);
    renderWithProviders(<ClinicProfileSection />, { permissions: ["settings.manage-clinic"] });

    const header = screen.getByText("Dados da clínica").parentElement?.parentElement;
    expect(header).toHaveClass("flex-wrap", "lg:flex-nowrap");
  });
});
