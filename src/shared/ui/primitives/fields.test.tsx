import { render, screen } from "@testing-library/react";
import { NativeSelect } from "@/shared/ui/components/NativeSelect";
import { Input } from "./input";
import { Select, SelectTrigger, SelectValue } from "./select";
import { Textarea } from "./textarea";

const fields = [
  ["Input", () => <Input aria-label="Campo" className="text-sm" />],
  ["Textarea", () => <Textarea aria-label="Campo" className="text-sm" />],
  [
    "SelectTrigger",
    () => (
      <Select>
        <SelectTrigger aria-label="Campo" className="text-sm">
          <SelectValue />
        </SelectTrigger>
      </Select>
    ),
  ],
  [
    "NativeSelect",
    () => (
      <NativeSelect aria-label="Campo" className="text-sm">
        <option>Um</option>
      </NativeSelect>
    ),
  ],
] as const;

describe("campos no toque", () => {
  it.each(fields)("%s usa 16px no toque e mantém text-sm com mouse", (_name, renderField) => {
    render(renderField());

    const field = screen.getByLabelText("Campo");
    expect(field).toHaveClass("pointer-coarse:text-base", "text-sm");
    expect(field).not.toHaveClass("text-base");
  });

  it.each(fields)("%s usa o raio de controle do design system", (_name, renderField) => {
    render(renderField());

    const field = screen.getByLabelText("Campo");
    expect(field).toHaveClass("rounded-control");
    expect(field).not.toHaveClass("rounded-md");
  });

  it("SelectTrigger tem altura mínima de 44px no toque e mantém h-10 com mouse", () => {
    render(
      <Select>
        <SelectTrigger aria-label="Campo">
          <SelectValue />
        </SelectTrigger>
      </Select>,
    );

    const trigger = screen.getByLabelText("Campo");
    expect(trigger).toHaveClass("pointer-coarse:min-h-11", "h-10");
    expect(trigger).not.toHaveClass("min-h-11");
  });
});
