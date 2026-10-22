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

describe("Button destrutivo", () => {
  it("pinta com o token destrutivo e, desabilitado, esmaece só até 80% de opacidade", () => {
    render(
      <Button variant="destructive" disabled>
        Excluir
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Excluir" });
    expect(button).toHaveClass("bg-destructive", "text-destructive-foreground", "disabled:opacity-80");
    expect(button).not.toHaveClass("disabled:opacity-50");
  });
});
