import { render, screen } from "@testing-library/react";
import { LuxDrawer } from ".";

describe("LuxDrawer sem a grade no rodapé", () => {
  it("monta as ações num grupo só, em linha que quebra, sem a grade e sem a largura mínima dela", () => {
    render(
      <LuxDrawer open onOpenChange={jest.fn()} title="Paciente" footer={<button type="button">Salvar</button>}>
        <p>detalhes</p>
      </LuxDrawer>,
    );

    const actionsGroup = screen.getByRole("button", { name: "Salvar" }).parentElement as HTMLElement;
    const footer = actionsGroup.parentElement as HTMLElement;
    expect(Array.from(footer.children)).toEqual([actionsGroup]);
    expect(actionsGroup).toHaveClass("flex-wrap");
    expect(footer).not.toHaveClass("sm:grid");
    expect(screen.getByRole("dialog")).not.toHaveClass("sm:min-w-[440px]");
  });
});

describe("LuxDrawer com conteúdo maior que a gaveta", () => {
  it("rola o corpo, e não a gaveta inteira, que recorta o conteúdo no canto arredondado", () => {
    render(
      <LuxDrawer open onOpenChange={jest.fn()} title="Paciente" footer={<button type="button">Salvar</button>}>
        <p>detalhes</p>
      </LuxDrawer>,
    );

    const body = screen.getByText("detalhes").parentElement as HTMLElement;
    expect(body).toHaveClass("flex-1", "overflow-y-auto");
    expect(screen.getByRole("dialog")).not.toHaveClass("overflow-y-auto");
  });
});
