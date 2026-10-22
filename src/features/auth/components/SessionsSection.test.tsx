import { screen } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { SessionsSection } from "./SessionsSection";

jest.mock("../actions", () => ({
  signOutAction: jest.fn(),
}));

describe("SessionsSection", () => {
  it("quebra o cabeçalho em linhas abaixo do desktop e o mantém em uma linha a partir dele", () => {
    mockFetch([]);
    renderWithProviders(<SessionsSection />);

    const header = screen.getByText("Sessões ativas").closest(".flex-row");
    expect(header).toHaveClass("flex-wrap", "lg:flex-nowrap");
  });
});
