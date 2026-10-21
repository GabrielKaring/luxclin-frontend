import { render, screen } from "@testing-library/react";
import { Button } from "./button";

describe("Button no toque", () => {
  it.each(["size-8", "h-8"])(
    "mantém o alvo mínimo de 44px quando o chamador fixa %s, sem mudar o tamanho com mouse",
    (fixedSize) => {
      render(
        <Button size="icon" className={fixedSize} aria-label="Editar">
          x
        </Button>,
      );

      const button = screen.getByRole("button", { name: "Editar" });
      expect(button).toHaveClass("pointer-coarse:min-h-11", "pointer-coarse:min-w-11", fixedSize, "text-sm");
      expect(button).not.toHaveClass("min-h-11");
      expect(button).not.toHaveClass("min-w-11");
    },
  );
});
