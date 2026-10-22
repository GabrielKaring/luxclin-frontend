import { render, screen } from "@testing-library/react";
import { Button } from "./button";

describe("Button no toque", () => {
  it("mantém o alvo mínimo de 44px quando o chamador fixa size-8, sem mudar o tamanho com mouse", () => {
    render(
      <Button size="icon" className="size-8" aria-label="Editar">
        x
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Editar" });
    expect(button).toHaveClass("pointer-coarse:min-h-11", "pointer-coarse:min-w-11", "size-8", "text-sm");
    expect(button).not.toHaveClass("min-h-11");
    expect(button).not.toHaveClass("min-w-11");
  });
});
