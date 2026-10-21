import { render, screen } from "@testing-library/react";
import { LuxDrawer } from "@/shared/ui";
import { AppointmentDetailsActions } from "./AppointmentDetailsActions";

function footerOf(buttonName: string) {
  return screen.getByRole("button", { name: buttonName }).parentElement as HTMLElement;
}

function childNames(element: HTMLElement) {
  return Array.from(element.children).map((child) => child.textContent);
}

describe("rodapé em grade da gaveta do agendamento com todas as ações", () => {
  function renderGridDrawerWithEveryAction() {
    render(
      <LuxDrawer
        open
        onOpenChange={jest.fn()}
        title="Agendamento"
        subtitle="Consulta de avaliação"
        footerGrid
        footer={
          <AppointmentDetailsActions
            recordHref="/prontuarios/1"
            showCheckIn
            showEdit
            showConfirm
            showReschedule
            showCancel
            showNoShow
            confirming={false}
            checkingIn={false}
            onEdit={jest.fn()}
            onConfirm={jest.fn()}
            onReschedule={jest.fn()}
            onCheckIn={jest.fn()}
            onNoShow={jest.fn()}
            onCancel={jest.fn()}
            onClose={jest.fn()}
          />
        }
      >
        <p>detalhes</p>
      </LuxDrawer>,
    );
  }

  it("põe as secundárias, depois as destrutivas e a principal na última célula, todas como células da grade", () => {
    renderGridDrawerWithEveryAction();

    expect(childNames(footerOf("Iniciar atendimento"))).toEqual([
      "Prontuário",
      "Reagendar paciente",
      "Editar",
      "Confirmar presença",
      "Marcar falta",
      "Cancelar agendamento",
      "Iniciar atendimento",
    ]);
  });

  it("mantém as destrutivas em vermelho e a principal sem o estilo destrutivo", () => {
    renderGridDrawerWithEveryAction();

    expect(screen.getByRole("button", { name: "Marcar falta" })).toHaveClass("text-danger-fg");
    expect(screen.getByRole("button", { name: "Cancelar agendamento" })).toHaveClass("text-danger-fg");
    expect(screen.getByRole("button", { name: "Iniciar atendimento" })).not.toHaveClass("text-danger-fg");
  });

  it("monta o rodapé em duas colunas a partir de sm, com a célula ímpar final ocupando a linha e a gaveta com 440px de mínimo", () => {
    renderGridDrawerWithEveryAction();

    expect(footerOf("Iniciar atendimento")).toHaveClass(
      "sm:grid",
      "sm:grid-cols-2",
      "sm:[&>*]:w-full",
      "sm:[&>*:last-child:nth-child(odd)]:col-span-2",
    );
    expect(screen.getByRole("dialog")).toHaveClass("sm:min-w-[440px]");
  });
});

describe("rodapé da gaveta sem a grade", () => {
  it("separa as ações à esquerda num grupo antes das ações, em linha que quebra, sem a largura mínima da grade", () => {
    render(
      <LuxDrawer
        open
        onOpenChange={jest.fn()}
        title="Paciente"
        footerLeading={<button type="button">Excluir</button>}
        footer={<button type="button">Salvar</button>}
      >
        <p>detalhes</p>
      </LuxDrawer>,
    );

    const leadingGroup = footerOf("Excluir");
    const actionsGroup = footerOf("Salvar");
    const footer = actionsGroup.parentElement as HTMLElement;
    expect(Array.from(footer.children)).toEqual([leadingGroup, actionsGroup]);
    expect(footer).toHaveClass("sm:flex-row", "sm:flex-wrap");
    expect(footer).not.toHaveClass("sm:grid");
    expect(screen.getByRole("dialog")).not.toHaveClass("sm:min-w-[440px]");
  });

  it("monta só o grupo das ações, sem grupo vazio antes dele", () => {
    render(
      <LuxDrawer
        open
        onOpenChange={jest.fn()}
        title="Agendamento"
        subtitle="Consulta de avaliação"
        footer={<button type="button">Fechar</button>}
      >
        <p>detalhes</p>
      </LuxDrawer>,
    );

    const actionsGroup = footerOf("Fechar");
    expect(Array.from((actionsGroup.parentElement as HTMLElement).children)).toEqual([actionsGroup]);
  });
});

describe("rodapé da gaveta do agendamento sem check-in", () => {
  function renderActionsWithoutCheckIn(showConfirm: boolean) {
    render(
      <AppointmentDetailsActions
        showCheckIn={false}
        showEdit
        showConfirm={showConfirm}
        showReschedule={false}
        showCancel
        showNoShow={false}
        confirming={false}
        checkingIn={false}
        onEdit={jest.fn()}
        onConfirm={jest.fn()}
        onReschedule={jest.fn()}
        onCheckIn={jest.fn()}
        onNoShow={jest.fn()}
        onCancel={jest.fn()}
        onClose={jest.fn()}
      />,
    );
  }

  it("põe Confirmar presença por último como ação principal, depois das destrutivas, e não mostra Fechar", () => {
    renderActionsWithoutCheckIn(true);

    expect(childNames(footerOf("Editar"))).toEqual(["Editar", "Cancelar agendamento", "Confirmar presença"]);
    expect(screen.getByRole("button", { name: "Confirmar presença" })).toHaveClass("bg-primary");
  });

  it("põe Fechar por último quando não há Confirmar presença", () => {
    renderActionsWithoutCheckIn(false);

    expect(childNames(footerOf("Editar"))).toEqual(["Editar", "Cancelar agendamento", "Fechar"]);
  });
});
