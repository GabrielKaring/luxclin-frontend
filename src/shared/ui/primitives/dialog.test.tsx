import { readFileSync } from "node:fs";
import { join } from "node:path";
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

describe("animação do DialogContent", () => {
  const css = readFileSync(join(__dirname, "../../../app/globals.css"), "utf8");

  function animationName(element: Element): string | undefined {
    let name: string | undefined;
    for (const [, selector, body] of css.matchAll(/(\[data-slot="dialog-content"\][^{,]*)\{([^}]*)\}/g)) {
      const declared = /animation-name:\s*([^;\s}]+)/.exec(body);
      if (declared && element.matches(selector.trim())) name = declared[1];
    }
    return name;
  }

  it("entra subindo com lux-rise quando nenhum movimento é pedido", () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    expect(animationName(screen.getByRole("dialog"))).toBe("lux-rise");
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
