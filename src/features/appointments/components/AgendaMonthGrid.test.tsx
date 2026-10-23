import { render, within } from "@testing-library/react";
import { LuxAppointmentBlock } from "@/shared/ui/components/AppointmentCard/AppointmentBlock";
import { appointment } from "../../../../tests/support/factories";
import { AgendaMonthGrid } from "./AgendaMonthGrid";

describe("AgendaMonthGrid", () => {
  it("anuncia o agendamento do mês como hora, status e nome, na mesma ordem do bloco da agenda", () => {
    const { container: month } = render(
      <AgendaMonthGrid
        days={["2026-10-08"]}
        month="2026-10"
        today="2026-10-08"
        appointments={[appointment({ status: "cancelled", patient_name: "Ana Souza" })]}
        onSelectDay={jest.fn()}
        onSelectAppointment={jest.fn()}
      />,
    );
    const { container: block } = render(
      <LuxAppointmentBlock time="13:00" patient="Ana Souza" status="cancelled" />,
    );

    expect(within(month).getByRole("button", { name: /Ana Souza/ })).toHaveAccessibleName("13:00 Cancelado Ana Souza");
    expect(within(block).getByRole("button")).toHaveAccessibleName("13:00 Cancelado Ana Souza");
  });
});
