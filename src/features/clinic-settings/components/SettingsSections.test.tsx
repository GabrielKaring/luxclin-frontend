import { render, screen } from "@testing-library/react";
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
