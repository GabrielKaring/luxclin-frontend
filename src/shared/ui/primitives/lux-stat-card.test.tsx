import { render, screen } from "@testing-library/react";
import { LuxStatCard } from "./lux-stat-card";

function frameOf(label: string): HTMLElement {
  return screen.getByText(label).parentElement!;
}

describe("LuxStatCard", () => {
  it("sem variante, fica na moldura de card, sem filete em degradê e sem elevação no hover", () => {
    const { container } = render(<LuxStatCard label="Receita" value="R$ 10" />);

    const frame = frameOf("Receita");
    expect(frame).toHaveClass("rounded-card", "shadow-card");
    expect(frame.className).not.toMatch(/shadow-raised|rounded-panel/);
    expect(container.querySelector('[class*="bg-linear"]')).toBeNull();
  });

  it("herói usa raio de painel, sombra elevada e o tamanho de estatística também no valor composto", () => {
    render(<LuxStatCard label="Receita" value={<strong>R$ 10</strong>} hero />);

    const frame = frameOf("Receita");
    expect(frame).toHaveClass("rounded-panel", "shadow-raised");
    expect(frame).not.toHaveClass("rounded-card");
    expect(screen.getByText("R$ 10").parentElement).toHaveClass("text-stat");
  });

  it("clicável mostra o cursor de clique e eleva a sombra no hover", () => {
    render(<LuxStatCard label="Receita" value="R$ 10" clickable />);

    expect(frameOf("Receita")).toHaveClass("cursor-pointer", "shadow-card", "hover:shadow-raised");
  });

  it.each([["R$ 18.450,00"], [42]])("valor simples %p ganha o tamanho que cabe na moldura", (value) => {
    render(<LuxStatCard label="Receita" value={value} />);

    expect(screen.getByText(String(value)).style.getPropertyValue("--stat-fit")).toMatch(/cqi$/);
  });

  it("valor composto não ganha tamanho calculado", () => {
    render(<LuxStatCard label="Receita" value={<strong>R$ 10</strong>} />);

    expect(screen.getByText("R$ 10").parentElement!.style.getPropertyValue("--stat-fit")).toBe("");
  });
});
