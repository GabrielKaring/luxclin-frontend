import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

describe("SettingsNav como seletor", () => {
  beforeAll(() => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.setPointerCapture ??= () => {};
    Element.prototype.releasePointerCapture ??= () => {};
    Element.prototype.scrollIntoView ??= () => {};
  });

  it("lista só as seções disponíveis, mostra a ativa e escolher uma troca a seção", async () => {
    const onSelect = jest.fn();
    render(<SettingsNav active="team" available={["clinic", "team", "security"]} onSelect={onSelect} />);

    const user = userEvent.setup();
    const trigger = screen.getByRole("combobox", { name: "Seção das configurações" });
    expect(trigger).toHaveTextContent("Equipe");

    await user.click(trigger);
    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual([
      "Clínica",
      "Equipe",
      "Segurança",
    ]);

    await user.click(screen.getByRole("option", { name: "Segurança" }));
    expect(onSelect).toHaveBeenCalledWith("security");
  });

  it("seletor e coluna de botões ficam num único landmark de navegação", () => {
    render(<SettingsNav active="team" available={["clinic", "team"]} onSelect={() => undefined} />);

    const [nav, ...rest] = screen.getAllByRole("navigation");
    expect(rest).toHaveLength(0);
    expect(nav).toHaveAccessibleName("Seções das configurações");
    expect(within(nav).getByRole("combobox", { name: "Seção das configurações" })).toBeInTheDocument();
    expect(within(nav).getAllByRole("button", { hidden: true })).toHaveLength(2);
  });
});
