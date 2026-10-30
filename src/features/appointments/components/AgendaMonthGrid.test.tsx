import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

  it("resume os agendamentos além dos três visíveis num botão com o total por extenso que leva ao dia", async () => {
    const onSelectDay = jest.fn();
    const sameDay = ["10", "11", "12", "13", "14", "15"].map((hour, index) =>
      appointment({ id: `a${index}`, scheduled_at: `2026-10-08T${hour}:00:00Z` }),
    );
    render(
      <AgendaMonthGrid
        days={["2026-10-07", "2026-10-08"]}
        month="2026-10"
        today="2026-10-08"
        appointments={sameDay}
        onSelectDay={onSelectDay}
        onSelectAppointment={jest.fn()}
      />,
    );

    await userEvent.setup().click(screen.getByRole("button", { name: "+3 agendamentos" }));

    expect(onSelectDay).toHaveBeenCalledWith("2026-10-08");
  });
});
