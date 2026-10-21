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
});
