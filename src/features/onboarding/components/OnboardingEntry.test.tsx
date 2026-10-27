import { render, screen } from "@testing-library/react";
import { OnboardingEntry } from "./OnboardingEntry";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn(), replace: jest.fn() }),
}));

jest.mock("../actions", () => ({
  startOnboardingSessionAction: () => new Promise(() => {}),
}));

describe("entrada do onboarding pelo link do convite", () => {
  it("enquanto valida o convite mostra o texto de carregamento com o indicador girando só sem preferência de movimento reduzido", () => {
    render(<OnboardingEntry token="convite" />);

    const loading = screen.getByText("Validando seu convite...");
    const spinner = loading.parentElement?.querySelector("svg");

    expect(spinner).toHaveClass("motion-safe:animate-spin");
    expect(spinner).not.toHaveClass("animate-spin");
  });
});
