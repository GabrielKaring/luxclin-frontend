import { render, screen, within } from "@testing-library/react";
import { LuxAppointmentBlock, LuxStatusBadge, type AppointmentStatus } from "@/shared/ui";
import { StatusLegend } from "./StatusLegend";

function statusTone(element: Element) {
  return [...element.classList].filter((name) => /^(bg|text)-status-/.test(name)).sort();
}

describe("status na legenda, no selo e no bloco da agenda", () => {
  it.each<AppointmentStatus>(["scheduled", "confirmed", "in_progress", "completed", "cancelled", "no_show"])(
    "o status %s tem o mesmo rótulo e o mesmo tom na legenda, no selo e no bloco",
    (status) => {
      const badge = render(<LuxStatusBadge status={status} />).container.firstElementChild!;
      const label = badge.textContent!;
      const block = render(<LuxAppointmentBlock time="09:00" patient="Ana Souza" status={status} />)
        .container.firstElementChild!;
      render(<StatusLegend />);
      const legendItem = within(screen.getByRole("group", { name: "Legenda dos status da agenda" }))
        .getByText(label);

      expect(statusTone(badge)).toHaveLength(2);
      expect(statusTone(legendItem)).toEqual(statusTone(badge));
      expect(statusTone(block)).toEqual(statusTone(badge));
      expect(within(block as HTMLElement).getByRole("button")).toHaveAccessibleName(new RegExp(label));
    },
  );
});
