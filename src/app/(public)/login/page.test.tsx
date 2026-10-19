import { screen } from "@testing-library/react";
import LoginPage from "./page";
import { renderWithProviders } from "../../../../tests/support/render";

jest.mock("../../../features/auth/actions", () => ({
  signInAction: jest.fn(),
}));

describe("página de login", () => {
  it("leva o paciente ao autocadastro pelo link da clínica", () => {
    renderWithProviders(<LoginPage />);

    expect(screen.getByRole("link", { name: "Sou paciente — criar conta" })).toHaveAttribute(
      "href",
      "/register/patient",
    );
  });
});
