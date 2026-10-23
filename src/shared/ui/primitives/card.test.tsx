import { render, screen } from "@testing-library/react";
import { Card, CardTitle } from "./card";

describe("Card", () => {
  it("separa do fundo pela sombra e pelo raio de card, sem borda", () => {
    render(<Card data-testid="card" />);

    const card = screen.getByTestId("card");
    expect(card).toHaveClass("rounded-card", "bg-surface", "shadow-card");
    expect(card.className).not.toMatch(/(^|\s)border(-|\s|$)/);
  });
});

describe("Card nas variantes", () => {
  it("herói troca o raio de card pelo de painel e a sombra de card pela elevada", () => {
    render(<Card data-testid="card" hero />);

    const card = screen.getByTestId("card");
    expect(card).toHaveClass("rounded-panel", "shadow-raised");
    expect(card).not.toHaveClass("rounded-card");
    expect(card).not.toHaveClass("shadow-card");
  });

  it("clicável mostra o cursor de clique, fica com a sombra de card em repouso e eleva a sombra no hover", () => {
    render(<Card data-testid="card" clickable />);

    const card = screen.getByTestId("card");
    expect(card).toHaveClass("cursor-pointer", "shadow-card", "hover:shadow-raised");
    expect(card).not.toHaveClass("shadow-raised");
  });
});

describe("CardTitle", () => {
  it("renderiza o texto filho como heading de nível 2 na escala text-h2", () => {
    render(<CardTitle>Agenda do dia</CardTitle>);

    expect(screen.getByRole("heading", { level: 2, name: "Agenda do dia" })).toHaveClass("text-h2");
  });
});
