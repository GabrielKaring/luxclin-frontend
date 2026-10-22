import { render, screen } from "@testing-library/react";
import { LuxEmptyState } from "./lux-empty-state";

describe("LuxEmptyState", () => {
  it("mostra o ícone em neutral-500", () => {
    render(<LuxEmptyState icon={<svg data-testid="icone" />} title="Nada por aqui" />);

    expect(screen.getByTestId("icone").parentElement).toHaveClass("text-neutral-500");
  });
});
