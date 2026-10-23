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

describe("gaveta de agendamento para quem só vê a própria agenda", () => {
  const PROFESSIONAL = ["appointments.view-own", "appointments.check-in", "medical-records.view"];

  it.each([
    { when: "ainda vai começar", scheduled_at: "2026-10-08T13:00:00Z" },
    { when: "já começou e não terminou", scheduled_at: "2026-10-08T09:45:00Z", ends_at: "2026-10-08T10:45:00Z" },
  ])("não oferece Editar, Cancelar, Confirmar presença nem Marcar falta no agendamento que $when", (when) => {
    renderWithProviders(
      <AppointmentDetailsDrawer
        appointment={appointment({ status: "scheduled", scheduled_at: when.scheduled_at, ends_at: when.ends_at })}
        open
        onOpenChange={jest.fn()}
        onEdit={jest.fn()}
        onReschedule={jest.fn()}
      />,
      { permissions: PROFESSIONAL },
    );

    expect(screen.getByRole("button", { name: "Iniciar atendimento" })).toBeInTheDocument();
    for (const action of ["Editar", "Cancelar agendamento", "Confirmar presença", "Marcar falta"]) {
      expect(screen.queryByRole("button", { name: action })).not.toBeInTheDocument();
    }
  });
});
