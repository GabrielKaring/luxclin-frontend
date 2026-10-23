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

  it("limita a altura à área visível e rola por dentro, com o X de fechar no próprio conteúdo", () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const content = screen.getByRole("dialog");
    expect(content).toHaveClass("max-h-[calc(100dvh-2rem)]", "overflow-y-auto");
    expect(content).toContainElement(screen.getByRole("button", { name: "Fechar" }));
  });

  it("deixa a altura máxima passada pelo className vencer a da base", () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined} className="max-h-[85dvh]">
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const content = screen.getByRole("dialog");
    expect(content).toHaveClass("max-h-[85dvh]");
    expect(content).not.toHaveClass("max-h-[calc(100dvh-2rem)]");
  });
});

describe("DialogTitle", () => {
  it("usa o tamanho h2 no lugar do h3", () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const title = screen.getByRole("heading", { name: "Título" });
    expect(title).toHaveClass("text-h2");
    expect(title).not.toHaveClass("text-h3");
  });
});
