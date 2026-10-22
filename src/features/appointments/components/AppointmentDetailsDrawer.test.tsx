import { screen } from "@testing-library/react";
import { renderWithProviders } from "../../../../tests/support/render";
import { appointment } from "../../../../tests/support/factories";
import { AppointmentDetailsDrawer } from "./AppointmentDetailsDrawer";

const BEFORE_START = "2026-10-08T10:00:00Z";

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(BEFORE_START));
});

afterEach(() => {
  jest.useRealTimers();
});

describe("rodapé da gaveta de agendamento pendente", () => {
  it("põe Editar e Confirmar presença na primeira linha e Cancelar agendamento antes de Iniciar atendimento na última", () => {
    renderWithProviders(
      <AppointmentDetailsDrawer
        appointment={appointment({ status: "scheduled", scheduled_at: "2026-10-08T13:00:00Z" })}
        open
        onOpenChange={jest.fn()}
        onEdit={jest.fn()}
        onReschedule={jest.fn()}
      />,
      { permissions: ["appointments.create", "appointments.edit", "appointments.check-in", "medical-records.view"] },
    );

    const footer = screen.getByRole("button", { name: "Iniciar atendimento" }).parentElement as HTMLElement;
    expect(Array.from(footer.children).map((child) => child.textContent)).toEqual([
      "Editar",
      "Confirmar presença",
      "Cancelar agendamento",
      "Iniciar atendimento",
    ]);
    expect(footer).toHaveClass("sm:grid", "sm:grid-cols-2");
  });
});
