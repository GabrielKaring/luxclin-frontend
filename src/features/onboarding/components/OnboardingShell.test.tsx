import { render } from "@testing-library/react";
import { OnboardingShell } from "./OnboardingShell";

describe("OnboardingShell", () => {
  it("pinta o fundo da tela com o canvas do app, não com o cinza neutral-50", () => {
    const { container } = render(<OnboardingShell>conteúdo</OnboardingShell>);

    const screenBackground = container.firstElementChild;
    expect(screenBackground).toHaveClass("bg-canvas");
    expect(screenBackground).not.toHaveClass("bg-neutral-50");
  });
});
