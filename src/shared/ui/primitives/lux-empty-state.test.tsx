import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LuxEmptyState } from "./lux-empty-state";

function exposedGraphics(container: HTMLElement): SVGElement[] {
  return [...container.querySelectorAll("svg")].filter((svg) => !svg.closest('[aria-hidden="true"]'));
}

describe("LuxEmptyState", () => {
  it("mostra o ícone em neutral-500", () => {
    render(<LuxEmptyState icon={<svg data-testid="icone" />} title="Nada por aqui" />);

    expect(screen.getByTestId("icone").parentElement).toHaveClass("text-neutral-500");
  });

  it("no primeiro uso, mostra título, mensagem e a ação sobre o tile de 48px, com o motivo da marca escondido do leitor de tela", () => {
    const { container } = render(
      <LuxEmptyState
        variant="first-use"
        icon={<svg data-testid="icone" />}
        title="Cadastre a primeira sala"
        message="Assim a agenda sabe onde cada atendimento acontece."
        action={<button type="button">Nova sala</button>}
      />,
    );

    expect(screen.getByRole("heading", { name: "Cadastre a primeira sala" })).toBeInTheDocument();
    expect(screen.getByText("Assim a agenda sabe onde cada atendimento acontece.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nova sala" })).toBeInTheDocument();
    expect(screen.getByTestId("icone").parentElement).toHaveClass("size-12");
    expect(container.querySelectorAll("svg").length).toBeGreaterThan(1);
    expect(exposedGraphics(container)).toEqual([]);
  });

  it("no tudo feito, mostra a frase, o número com o rótulo e o brilho brand escondido, sem nenhuma ação", () => {
    const { container } = render(
      <LuxEmptyState
        variant="all-clear"
        title="Dia livre"
        message="Nenhum atendimento nas próximas horas."
        stat={{ value: 12, label: "atendimentos concluídos hoje" }}
      />,
    );

    expect(screen.getByRole("heading", { name: "Dia livre" })).toBeInTheDocument();
    expect(screen.getByText("Nenhum atendimento nas próximas horas.")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("atendimentos concluídos hoje")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toHaveClass("text-brand");
    expect(exposedGraphics(container)).toEqual([]);
  });

  it("sem resultado, oferece limpar a busca com o ícone em neutral-500", async () => {
    const onClearSearch = jest.fn();
    const { container } = render(
      <LuxEmptyState variant="no-results" title="Nenhum paciente encontrado" onClearSearch={onClearSearch} />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }));

    expect(onClearSearch).toHaveBeenCalledTimes(1);
    expect(container.querySelector("svg")!.closest(".text-neutral-500")).not.toBeNull();
  });

  it("sem resultado e com uma ação própria, mostra a ação no lugar de limpar a busca", () => {
    render(
      <LuxEmptyState
        variant="no-results"
        title="Nenhum paciente encontrado"
        onClearSearch={jest.fn()}
        action={<button type="button">Remover filtros</button>}
      />,
    );

    expect(screen.getByRole("button", { name: "Remover filtros" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpar busca" })).not.toBeInTheDocument();
  });
});
