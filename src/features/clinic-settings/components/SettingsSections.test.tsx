import { render, screen, within } from "@testing-library/react";
import { SettingsSections } from "./SettingsSections";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

describe("SettingsSections com mais de uma seção", () => {
  it("deixa a coluna de conteúdo encolher abaixo da largura do que ela contém", () => {
    render(<SettingsSections sections={{ clinic: <p>Conteúdo da clínica</p>, team: <p>Equipe</p> }} />);

    expect(screen.getByText("Conteúdo da clínica").parentElement).toHaveClass("min-w-0");
  });
});

describe("SettingsSections entre lg e xl", () => {
  it("abaixo de xl mostra o seletor de seções numa coluna só, e a coluna lateral de botões só aparece a partir de xl", () => {
    render(<SettingsSections sections={{ clinic: <p>Conteúdo da clínica</p>, team: <p>Equipe</p> }} />);

    const nav = screen.getByRole("navigation", { name: "Seções das configurações" });
    const grid = nav.parentElement as HTMLElement;
    expect(grid).toHaveClass("xl:grid-cols-[13rem_minmax(0,1fr)]");
    expect(grid.className).not.toMatch(/(^|\s)lg:grid-cols/);

    const select = within(nav).getByRole("combobox", { name: "Seção das configurações" }).closest(".xl\\:hidden");
    expect(select).not.toBeNull();

    const column = within(nav).getAllByRole("button", { hidden: true })[0].parentElement;
    expect(column).toHaveClass("hidden", "xl:flex");
    expect(column).not.toHaveClass("lg:flex");
  });
});
