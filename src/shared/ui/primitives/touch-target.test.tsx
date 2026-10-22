import { render, screen } from "@testing-library/react";
import { Checkbox } from "./checkbox";
import { LuxToggle } from "./lux-toggle";

const TOUCH_AREA = [
  "pointer-coarse:relative",
  "pointer-coarse:after:absolute",
  "pointer-coarse:after:left-1/2",
  "pointer-coarse:after:top-1/2",
  "pointer-coarse:after:size-11",
  "pointer-coarse:after:-translate-x-1/2",
  "pointer-coarse:after:-translate-y-1/2",
];

const controls = [
  ["interruptor", () => <LuxToggle checked={false} onCheckedChange={() => undefined} label="Controle" />, "switch", ["h-5", "w-9"]],
  ["caixa de seleção", () => <Checkbox aria-label="Controle" />, "checkbox", ["size-4"]],
] as const;

describe("controles pequenos no toque", () => {
  it.each(controls)(
    "%s ganha área de toque de 44px centrada sem mudar o desenho",
    (_name, renderControl, role, drawing) => {
      render(renderControl());

      const control = screen.getByRole(role, { name: "Controle" });
      expect(control).toHaveClass(...TOUCH_AREA, ...drawing);
      expect(control).not.toHaveClass("relative");
      expect(control).not.toHaveClass("size-11");
      expect(control).not.toHaveClass("min-h-11");
    },
  );
});
