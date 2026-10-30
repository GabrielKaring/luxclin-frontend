import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { LuxDatePicker } from "./lux-date-picker";

const SAO_PAULO = "America/Sao_Paulo";
const NINE_THIRTY_PM_OCT_7_IN_SAO_PAULO = new Date("2026-10-08T00:30:00Z");

beforeEach(() => {
  jest.useFakeTimers({ now: NINE_THIRTY_PM_OCT_7_IN_SAO_PAULO, advanceTimers: true });
});

afterEach(() => {
  jest.useRealTimers();
});

function renderPicker(initial = "") {
  const recorded = jest.fn();

  function Harness() {
    const [value, setValue] = useState(initial);
    return (
      <>
        <label htmlFor="date">Data</label>
        <LuxDatePicker
          id="date"
          value={value}
          timeZone={SAO_PAULO}
          onValueChange={(next) => {
            recorded(next);
            setValue(next);
          }}
        />
      </>
    );
  }

  render(<Harness />);
  return { recorded, user: userEvent.setup({ advanceTimers: jest.advanceTimersByTime }) };
}

async function openCalendar(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Abrir calendário" }));
  return screen.findByRole("grid");
}

describe("LuxDatePicker", () => {
  it("escolher um dia no calendário grava a data em YYYY-MM-DD, mostra dd/mm/aaaa no campo e fecha o calendário", async () => {
    const { recorded, user } = renderPicker();

    const grid = await openCalendar(user);
    await user.click(within(grid).getByRole("button", { name: /15 de outubro de 2026/ }));

    expect(recorded).toHaveBeenLastCalledWith("2026-10-15");
    expect(screen.getByLabelText("Data")).toHaveValue("15/10/2026");
    expect(screen.queryByRole("dialog", { name: "Calendário" })).not.toBeInTheDocument();
  });

  it("data digitada só com números ganha as barras, grava YYYY-MM-DD e aparece selecionada no calendário", async () => {
    const { recorded, user } = renderPicker();

    await user.type(screen.getByLabelText("Data"), "20112026");

    expect(screen.getByLabelText("Data")).toHaveValue("20/11/2026");
    expect(recorded).toHaveBeenLastCalledWith("2026-11-20");
    const grid = await openCalendar(user);
    expect(grid).toHaveAccessibleName("novembro 2026");
    expect(within(grid).getByRole("gridcell", { selected: true })).toHaveTextContent(/^20$/);
  });

  it("o calendário fala pt-BR, começa a semana no domingo e destaca hoje pelo fuso da clínica, não pelo do aparelho", async () => {
    const { user } = renderPicker();

    const grid = await openCalendar(user);

    const weekdays = Array.from(grid.querySelectorAll("thead th")).map((th) => th.getAttribute("aria-label"));
    expect(weekdays[0]).toBe("domingo");
    expect(weekdays[6]).toBe("sábado");
    expect(within(grid).getByRole("button", { name: /^Hoje, quarta-feira, 7 de outubro de 2026/ })).toBeInTheDocument();
    expect(within(grid).queryByRole("button", { name: /^Hoje, quinta-feira, 8 de outubro/ })).not.toBeInTheDocument();
  });

  it("ao abrir, o foco vai para o dia escolhido, as setas mudam o dia e Enter escolhe o dia em foco", async () => {
    const { recorded, user } = renderPicker("2026-10-20");

    const grid = await openCalendar(user);
    await waitFor(() => expect(within(grid).getByRole("button", { name: /20 de outubro de 2026/ })).toHaveFocus());
    await user.keyboard("{ArrowRight}{ArrowDown}");
    await waitFor(() => expect(within(grid).getByRole("button", { name: /28 de outubro de 2026/ })).toHaveFocus());
    await user.keyboard("{Enter}");

    expect(recorded).toHaveBeenLastCalledWith("2026-10-28");
    expect(screen.getByLabelText("Data")).toHaveValue("28/10/2026");
    expect(screen.queryByRole("dialog", { name: "Calendário" })).not.toBeInTheDocument();
  });
});
