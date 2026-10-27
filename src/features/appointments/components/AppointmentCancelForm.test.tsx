import { render, screen } from "@testing-library/react";
import { AppointmentCancelForm } from "./AppointmentCancelForm";

describe("AppointmentCancelForm", () => {
  it("confirma o cancelamento com o botão destrutivo", () => {
    render(
      <AppointmentCancelForm reason="Paciente pediu" onReasonChange={() => {}} pending={false} onBack={() => {}} onConfirm={() => {}} />,
    );

    expect(screen.getByRole("button", { name: "Confirmar cancelamento" })).toHaveClass("bg-destructive");
  });
});
