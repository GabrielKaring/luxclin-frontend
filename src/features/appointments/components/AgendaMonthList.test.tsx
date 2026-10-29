import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../../tests/support/render";
import { appointment } from "../../../../tests/support/factories";
import { AgendaMonthList } from "./AgendaMonthList";

describe("AgendaMonthList", () => {
  const lastOfOctober = appointment({ id: "out", patient_name: "Otto Outubro", scheduled_at: "2026-10-31T13:00:00Z" });
  const lateOnTenth = appointment({ id: "late", patient_name: "Bruno Tarde", scheduled_at: "2026-11-10T18:00:00Z" });
  const earlyOnTenth = appointment({ id: "early", patient_name: "Ana Cedo", scheduled_at: "2026-11-10T12:00:00Z" });
  const lastNightInClinic = appointment({ id: "night", patient_name: "Nina Noite", scheduled_at: "2026-12-01T02:30:00Z" });
  const firstOfDecember = appointment({ id: "dec", patient_name: "Davi Dezembro", scheduled_at: "2026-12-01T15:00:00Z" });

  function renderNovember(onSelectAppointment = jest.fn()) {
    renderWithProviders(
      <AgendaMonthList
        days={["2026-10-31", "2026-11-02", "2026-11-10", "2026-11-30", "2026-12-01"]}
        month="2026-11"
        today="2026-11-10"
        appointments={[firstOfDecember, lateOnTenth, lastNightInClinic, lastOfOctober, earlyOnTenth]}
        onSelectAppointment={onSelectAppointment}
      />,
    );
    return onSelectAppointment;
  }

  it("lista só os dias do mês com agendamento, em ordem, agrupados no fuso da clínica e com hoje marcado", () => {
    renderNovember();

    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Terça-feira, 10 de novembro",
      "Segunda-feira, 30 de novembro",
    ]);
    expect(headings[0]).toHaveAttribute("aria-current", "date");
    expect(headings[1]).not.toHaveAttribute("aria-current");

    const [tenth, thirtieth] = screen.getAllByRole("region");
    expect(within(tenth).getAllByRole("button", { name: /Ana Cedo|Bruno Tarde/ }).map((card) => card.textContent)).toEqual([
      expect.stringContaining("Ana Cedo"),
      expect.stringContaining("Bruno Tarde"),
    ]);
    expect(within(thirtieth).getByText("Nina Noite")).toBeInTheDocument();
    expect(screen.queryByText("Otto Outubro")).not.toBeInTheDocument();
    expect(screen.queryByText("Davi Dezembro")).not.toBeInTheDocument();
  });

  it("o cartão do agendamento aberto com lembrete não enviado mostra o aviso, e o cartão sem esse lembrete não", () => {
    const withoutReminder = appointment({ id: "ok", patient_name: "Olga Avisada", scheduled_at: "2026-11-10T12:00:00Z" });
    const reminderFailed = appointment({
      id: "failed",
      status: "scheduled",
      patient_name: "Fabio Sem Aviso",
      scheduled_at: "2026-11-10T14:00:00Z",
      reminder: { status: "not_sent", reason: "quota_exhausted" },
    });

    renderWithProviders(
      <AgendaMonthList
        days={["2026-11-10"]}
        month="2026-11"
        today="2026-11-10"
        appointments={[withoutReminder, reminderFailed]}
        onSelectAppointment={jest.fn()}
      />,
    );

    expect(within(screen.getByRole("button", { name: /Fabio Sem Aviso/ })).getByText("Lembrete não enviado")).toBeInTheDocument();
    expect(within(screen.getByRole("button", { name: /Olga Avisada/ })).queryByText("Lembrete não enviado")).not.toBeInTheDocument();
  });

  it("abre os detalhes do agendamento tocado", async () => {
    const onSelectAppointment = renderNovember();

    await userEvent.click(screen.getByText("Nina Noite"));

    expect(onSelectAppointment).toHaveBeenCalledWith(lastNightInClinic);
  });
});
