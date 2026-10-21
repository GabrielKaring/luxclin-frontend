import { render, screen } from "@testing-library/react";
import { Dialog, DialogContent, DialogTitle } from "./dialog";

describe("DialogContent", () => {
  it("dá ao X de fechar um alvo de 44px no toque sem crescer o ícone", () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const close = screen.getByRole("button", { name: "Fechar" });
    expect(close).toHaveClass("pointer-coarse:size-11", "right-4", "top-4");
    expect(close).not.toHaveClass("size-11");
    expect(close.querySelector("svg")).toHaveClass("size-5");
  });
});
