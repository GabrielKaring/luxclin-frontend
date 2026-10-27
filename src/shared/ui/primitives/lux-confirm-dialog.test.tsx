import { render, screen } from "@testing-library/react";
import { LuxConfirmDialog } from "./lux-confirm-dialog";

describe("LuxConfirmDialog", () => {
  it("confirma a ação destrutiva com o botão destrutivo", () => {
    render(
      <LuxConfirmDialog
        open
        onOpenChange={() => {}}
        title="Excluir sala"
        description="A sala sai da agenda."
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "Excluir" })).toHaveClass("bg-destructive");
  });
});
