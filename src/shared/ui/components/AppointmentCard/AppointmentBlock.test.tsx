import { render, screen } from "@testing-library/react";
import { LuxAppointmentBlock } from "./AppointmentBlock";

describe("LuxAppointmentBlock", () => {
  it("no cancelado, risca o nome do paciente sobre o fundo hachurado e anuncia o status", () => {
    const { container } = render(
      <LuxAppointmentBlock time="09:00" patient="Ana Souza" status="cancelled" />,
    );

    expect(screen.getByText("Ana Souza")).toHaveClass("line-through");
    expect(container.firstElementChild).toHaveClass("lux-hatch");
    expect(screen.getByRole("button")).toHaveAccessibleName(/Cancelado/);
  });

  it("em atendimento, emoldura com a borda brand e mostra o ponto pulsando, sem riscar o nome", () => {
    const { container } = render(
      <LuxAppointmentBlock time="09:00" patient="Ana Souza" status="in_progress" />,
    );
    const block = container.firstElementChild!;

    expect(block).toHaveClass("border-2", "border-brand");
    expect(block.querySelector(".lux-pulse")).not.toBeNull();
    expect(block).not.toHaveClass("lux-hatch");
    expect(screen.getByText("Ana Souza")).not.toHaveClass("line-through");
  });

  it("desliga a transição de cor e sombra com prefers-reduced-motion", () => {
    const { container } = render(<LuxAppointmentBlock time="09:00" patient="Ana Souza" />);

    expect(container.firstElementChild).toHaveClass("motion-reduce:transition-none");
  });
});
