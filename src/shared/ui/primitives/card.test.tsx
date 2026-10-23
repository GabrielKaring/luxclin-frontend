import { render, screen } from "@testing-library/react";
import { Card } from "./card";

describe("Card", () => {
  it("separa do fundo pela sombra e pelo raio de card, sem borda", () => {
    render(<Card data-testid="card" />);

    const card = screen.getByTestId("card");
    expect(card).toHaveClass("rounded-card", "bg-surface", "shadow-card");
    expect(card.className).not.toMatch(/(^|\s)border(-|\s|$)/);
  });
});
