import { render, screen } from "@testing-library/react";
import { Sheet, SheetContent, SheetTitle } from "./sheet";

describe("SheetContent", () => {
  it.each([
    ["top", "rounded-b-card"],
    ["bottom", "rounded-t-card"],
    ["left", "rounded-r-card"],
    ["right", "rounded-l-card"],
  ] as const)(
    "presa em %s, arredonda só o canto voltado para a tela, recorta o conteúdo nele, com a sombra de impressão e sem borda",
    (side, innerCorner) => {
      render(
        <Sheet open>
          <SheetContent side={side} aria-describedby={undefined}>
            <SheetTitle>Painel</SheetTitle>
          </SheetContent>
        </Sheet>,
      );

      const content = screen.getByRole("dialog");
      expect(content).toHaveClass("shadow-print", "overflow-hidden", innerCorner);
      expect(content.className).not.toMatch(/(^|\s)border(-[trbl])?(\s|$)/);
    },
  );
});
