import { render, screen } from "@testing-library/react";
import { LuxDrawer } from "@/shared/ui";
import { AppointmentDestructiveActions, AppointmentDetailsActions } from "./AppointmentDetailsActions";

function renderDrawerWithEveryAction() {
  render(
    <LuxDrawer
      open
      onOpenChange={jest.fn()}
      title="Agendamento"
      subtitle="Consulta de avaliação"
      footerLeading={
        <AppointmentDestructiveActions showCancel showNoShow onNoShow={jest.fn()} onCancel={jest.fn()} />
      }
      footer={
        <AppointmentDetailsActions
          recordHref="/prontuarios/1"
          showCheckIn
          showEdit
          showConfirm
          showReschedule
          confirming={false}
          checkingIn={false}
          onEdit={jest.fn()}
          onConfirm={jest.fn()}
          onReschedule={jest.fn()}
          onCheckIn={jest.fn()}
          onClose={jest.fn()}
        />
      }
    >
      <p>detalhes</p>
    </LuxDrawer>,
  );

  const primaryGroup = screen.getByRole("button", { name: "Iniciar atendimento" }).parentElement as HTMLElement;
  const destructiveGroup = screen.getByRole("button", { name: "Cancelar agendamento" }).parentElement as HTMLElement;
  return { primaryGroup, destructiveGroup, footer: primaryGroup.parentElement as HTMLElement };
}

function actionNames(group: HTMLElement) {
  return Array.from(group.children).map((child) => child.textContent);
}

describe("rodapé da gaveta do agendamento com todas as ações", () => {
  it("mantém as ações no rodapé com a principal por último à direita e as destrutivas à esquerda", () => {
    const { primaryGroup, destructiveGroup, footer } = renderDrawerWithEveryAction();

    expect(actionNames(primaryGroup)).toEqual([
      "Prontuário",
      "Reagendar paciente",
      "Editar",
      "Confirmar presença",
      "Iniciar atendimento",
    ]);
    expect(actionNames(destructiveGroup)).toEqual(["Marcar falta", "Cancelar agendamento"]);
    expect(Array.from(footer.children)).toEqual([destructiveGroup, primaryGroup]);
  });

  it("deixa o rodapé e os dois grupos quebrarem linha, com a direita alinhada ao fim", () => {
    const { primaryGroup, destructiveGroup, footer } = renderDrawerWithEveryAction();

    expect(footer).toHaveClass("sm:flex-row", "sm:flex-wrap");
    expect(destructiveGroup).toHaveClass("flex-wrap");
    expect(primaryGroup).toHaveClass("flex-wrap", "justify-end");
  });
});

describe("rodapé da gaveta sem ações à esquerda", () => {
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

    const actionsGroup = screen.getByRole("button", { name: "Fechar" }).parentElement as HTMLElement;
    expect(Array.from((actionsGroup.parentElement as HTMLElement).children)).toEqual([actionsGroup]);
  });
});
