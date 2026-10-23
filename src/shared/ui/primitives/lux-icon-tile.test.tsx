import { render, screen } from "@testing-library/react";
import { LuxIconTile } from "./lux-icon-tile";

describe("LuxIconTile", () => {
  it.each([
    { tom: "padrão", tone: undefined, esperado: ["bg-blush", "text-primary-800"] },
    { tom: "blush", tone: "blush" as const, esperado: ["bg-blush", "text-primary-800"] },
    { tom: "accent", tone: "accent" as const, esperado: ["bg-accent-50", "text-accent-800"] },
  ])("no tom $tom, pinta o fundo e o ícone do tom, em 40px de raio 12 e escondido do leitor de tela", ({ tone, esperado }) => {
    render(<LuxIconTile icon={<svg data-testid="icone" />} tone={tone} />);

    const tile = screen.getByTestId("icone").parentElement!;
    expect(tile).toHaveClass(...esperado, "size-10", "rounded-lg");
    expect(tile).toHaveAttribute("aria-hidden", "true");
  });

  it("no tamanho lg, ocupa 48px no lugar dos 40px", () => {
    render(<LuxIconTile icon={<svg data-testid="icone" />} size="lg" />);

    const tile = screen.getByTestId("icone").parentElement!;
    expect(tile).toHaveClass("size-12");
    expect(tile).not.toHaveClass("size-10");
  });
});
