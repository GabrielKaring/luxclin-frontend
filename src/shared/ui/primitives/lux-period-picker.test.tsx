import { render, screen } from "@testing-library/react";
import { LuxPeriodPicker } from "./lux-period-picker";

describe("LuxPeriodPicker", () => {
  it("mês e ano dividem a linha abaixo de sm e voltam às larguras fixas a partir de sm", () => {
    render(<LuxPeriodPicker value="2026-10" maxPeriod="2026-10" onChange={() => undefined} />);

    const month = screen.getByRole("combobox", { name: "Mês" });
    const year = screen.getByRole("combobox", { name: "Ano" });

    expect(month).toHaveClass("min-w-0", "flex-1", "sm:w-40", "sm:flex-none");
    expect(month).not.toHaveClass("w-40");
    expect(year).toHaveClass("shrink-0", "sm:w-28");
    expect(year).not.toHaveClass("w-28");
    expect(month.parentElement).not.toHaveClass("flex-wrap");
  });
});
