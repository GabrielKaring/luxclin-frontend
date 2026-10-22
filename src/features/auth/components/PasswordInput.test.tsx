import { render, screen } from "@testing-library/react";
import { PasswordInput } from "./PasswordInput";

describe("PasswordInput no toque", () => {
  it("botão de mostrar senha ganha área de toque de 44px centrada sem mudar o desenho", () => {
    render(<PasswordInput id="senha" aria-label="Senha" />);

    const toggle = screen.getByRole("button", { name: "Mostrar senha" });
    expect(toggle).toHaveClass(
      "pointer-coarse:after:absolute",
      "pointer-coarse:after:left-1/2",
      "pointer-coarse:after:top-1/2",
      "pointer-coarse:after:size-11",
      "pointer-coarse:after:-translate-x-1/2",
      "pointer-coarse:after:-translate-y-1/2",
      "absolute",
      "right-1.5",
      "p-2",
    );
    for (const forbidden of ["pointer-coarse:relative", "size-11", "min-h-11"]) {
      expect(toggle).not.toHaveClass(forbidden);
    }
    expect(toggle.querySelector("svg")).toHaveClass("size-4");
  });
});
