import { readFileSync } from "node:fs";
import { join } from "node:path";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./dialog";

function OpenedWithoutTrigger({ onCloseAutoFocus }: Readonly<{ onCloseAutoFocus?: (event: Event) => void }>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button">Antes do diálogo</button>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir pelo estado
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>
    </>
  );
}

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

  it("usa o raio de card e a sombra de impressão, sem borda", () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    const content = screen.getByRole("dialog");
    expect(content).toHaveClass("rounded-card", "shadow-print");
    expect(content).not.toHaveClass("border");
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

describe("foco ao fechar o DialogContent", () => {
  it("devolve o foco a quem abriu o diálogo controlado por estado, sem Trigger", async () => {
    const user = userEvent.setup();
    render(<OpenedWithoutTrigger />);

    await user.click(screen.getByRole("button", { name: "Abrir pelo estado" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir pelo estado" })).toHaveFocus();
  });

  it("devolve o foco a quem abriu sem rolar a página até ele", async () => {
    const user = userEvent.setup();
    render(<OpenedWithoutTrigger />);
    const opener = screen.getByRole("button", { name: "Abrir pelo estado" });

    await user.click(opener);
    const focus = jest.spyOn(opener, "focus");
    await user.keyboard("{Escape}");

    expect(opener).toHaveFocus();
    expect(focus).toHaveBeenCalled();
    expect(focus.mock.calls.every(([options]) => options?.preventScroll === true)).toBe(true);
  });

  it("respeita o consumidor que cancela a devolução do foco e o leva para outro lugar", async () => {
    const user = userEvent.setup();
    render(
      <OpenedWithoutTrigger
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          screen.getByRole("button", { name: "Antes do diálogo" }).focus();
        }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Abrir pelo estado" }));
    await user.keyboard("{Escape}");

    expect(screen.getByRole("button", { name: "Antes do diálogo" })).toHaveFocus();
  });

  it("devolve o foco ao Trigger no diálogo aberto por ele", async () => {
    const user = userEvent.setup();
    render(
      <Dialog>
        <DialogTrigger>Abrir pelo trigger</DialogTrigger>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>,
    );

    await user.click(screen.getByRole("button", { name: "Abrir pelo trigger" }));
    await user.click(screen.getByRole("button", { name: "Fechar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir pelo trigger" })).toHaveFocus();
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
  it("usa só a escala h2, sem peso próprio por cima dela", () => {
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
    expect(title).not.toHaveClass("font-semibold");
  });
});
