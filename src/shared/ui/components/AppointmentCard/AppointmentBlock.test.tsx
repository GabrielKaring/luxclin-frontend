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

  it("desenha o contorno de foco por dentro do botão, para não ser cortado pela célula", () => {
    render(<LuxAppointmentBlock time="09:00" patient="Ana Souza" />);

    expect(screen.getByRole("button")).toHaveClass("focus-visible:outline-2", "focus-visible:-outline-offset-2");
  });

  it("desliga a transição de cor e sombra com prefers-reduced-motion", () => {
    const { container } = render(<LuxAppointmentBlock time="09:00" patient="Ana Souza" />);

    expect(container.firstElementChild).toHaveClass("motion-reduce:transition-none");
  });

  it.each([
    { density: "short", service: "Limpeza de pele", name: "09:00 Pendente Ana Lima, Limpeza de pele" },
    { density: "full", service: "Limpeza de pele", name: "09:00 Pendente Ana Lima, Limpeza de pele" },
    { density: "full", service: undefined, name: "09:00 Pendente Ana Lima" },
  ] as const)("na densidade $density, com procedimento $service, o nome da paciente aparece uma vez só no texto e o nome acessível é $name", ({ density, service, name }) => {
    render(<LuxAppointmentBlock time="09:00" patient="Ana Lima" service={service} status="scheduled" density={density} />);
    const button = screen.getByRole("button");

    expect(button.textContent?.split("Ana Lima")).toHaveLength(2);
    expect(button).toHaveAccessibleName(name);
  });

  it("em revisão, o nome acessível anuncia a revisão entre o status e o nome", () => {
    render(<LuxAppointmentBlock time="09:00" patient="Ana Lima" status="scheduled" inReview density="compact" />);

    expect(screen.getByRole("button")).toHaveAccessibleName("09:00 Pendente Em revisão Ana Lima");
  });
});
