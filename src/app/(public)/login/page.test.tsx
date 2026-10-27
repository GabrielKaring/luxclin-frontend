import { screen, within } from "@testing-library/react";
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

  it("abaixo do formulário põe a troca para o cadastro da clínica antes do link do paciente", () => {
    renderWithProviders(<LoginPage />);

    const main = within(screen.getByRole("main"));
    const clinic = main.getByRole("link", { name: "Cadastre sua clínica" });
    const patient = main.getByRole("link", { name: "Sou paciente — criar conta" });

    expect(clinic.compareDocumentPosition(patient) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a partir de lg mantém o link do paciente abaixo do formulário", () => {
    renderWithProviders(<LoginPage />);

    const patient = within(screen.getByRole("main")).getByRole("link", {
      name: "Sou paciente — criar conta",
    });

    expect(patient.closest(".lg\\:hidden")).toBeNull();
    expect(patient.closest(".hidden")).toBeNull();
  });

  it("com toque dá 44px de alvo aos links abaixo do formulário, sem mudar a altura com mouse", () => {
    renderWithProviders(<LoginPage />);

    const main = within(screen.getByRole("main"));
    for (const name of ["Cadastre sua clínica", "Sou paciente — criar conta"]) {
      const link = main.getByRole("link", { name });
      expect(link).toHaveClass("pointer-coarse:inline-block", "pointer-coarse:leading-11");
      expect(link).not.toHaveClass("leading-11");
    }
  });
});
