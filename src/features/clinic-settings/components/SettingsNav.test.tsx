import { render, screen } from "@testing-library/react";
import { SETTINGS_SECTIONS, SettingsNav } from "./SettingsNav";

describe("SettingsNav no toque", () => {
  it("cada seção tem altura mínima de 44px no toque e mantém o py-2 com mouse", () => {
    render(
      <SettingsNav
        active="clinic"
        available={SETTINGS_SECTIONS.map((section) => section.id)}
        onSelect={() => undefined}
      />,
    );

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(SETTINGS_SECTIONS.length);
    for (const button of buttons) {
      expect(button).toHaveClass("pointer-coarse:min-h-11", "py-2");
      expect(button).not.toHaveClass("min-h-11");
    }
  });
});
