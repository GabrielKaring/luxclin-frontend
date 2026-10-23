import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { appointment } from "../../../../tests/support/factories";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { AgendaGrid } from "./AgendaGrid";
import { AgendaWeekGrid } from "./AgendaWeekGrid";

const DAY = "2026-10-08";
const PROFESSIONAL = { id: "p1", name: "Dra. Bia" };
const twoHoursAtNine = appointment({
  scheduled_at: "2026-10-08T12:00:00Z",
  duration_minutes: 120,
  patient_name: "Ana Lima",
});

beforeEach(() => {
  mockFetch([{ path: "/api/v1/clinic/settings", body: { data: { business_hours: [] } } }]);
});

describe("AgendaGrid, coluna única da profissional", () => {
  it("cria agendamento só nas horas livres, com a hora e a profissional da célula, e abre o atendimento pelo bloco", async () => {
    const onSelectSlot = jest.fn();
    const onSelectAppointment = jest.fn();
    const user = userEvent.setup();

    renderWithProviders(
      <AgendaGrid
        date={DAY}
        appointments={[twoHoursAtNine]}
        professionals={[PROFESSIONAL]}
        onSelectSlot={onSelectSlot}
        onSelectAppointment={onSelectAppointment}
      />,
    );

    for (const cell of screen.getAllByRole("button", { name: "Criar agendamento neste horário" })) {
      await user.click(cell);
    }
    const times = onSelectSlot.mock.calls.map(([prefill]) => prefill.time);

    expect(times).toEqual(["08:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"]);
    expect(onSelectSlot).toHaveBeenCalledWith({ date: DAY, time: "11:00", professionalId: PROFESSIONAL.id });

    await user.click(screen.getByRole("button", { name: "09:00 Pendente Ana Lima" }));

    expect(onSelectAppointment).toHaveBeenCalledWith(twoHoursAtNine);
  });

  it("a hora coberta só por um cancelado continua oferecendo criar", async () => {
    const onSelectSlot = jest.fn();
    const user = userEvent.setup();

    renderWithProviders(
      <AgendaGrid
        date={DAY}
        appointments={[{ ...twoHoursAtNine, status: "cancelled" }]}
        professionals={[PROFESSIONAL]}
        onSelectSlot={onSelectSlot}
        onSelectAppointment={jest.fn()}
      />,
    );

    for (const cell of screen.getAllByRole("button", { name: "Criar agendamento neste horário" })) {
      await user.click(cell);
    }
    const times = onSelectSlot.mock.calls.map(([prefill]) => prefill.time);

    expect(times).toEqual(expect.arrayContaining(["09:00", "10:00"]));
    expect(times).toHaveLength(11);
  });

  it("na tela sem hover, o + da faixa de criar ao lado do bloco fica sempre visível", () => {
    renderWithProviders(
      <AgendaGrid
        date={DAY}
        appointments={[{ ...twoHoursAtNine, status: "cancelled" }]}
        professionals={[PROFESSIONAL]}
        onSelectSlot={jest.fn()}
        onSelectAppointment={jest.fn()}
      />,
    );
    const icons = screen
      .getAllByRole("button", { name: "Criar agendamento neste horário" })
      .flatMap((cell) => [...cell.querySelectorAll("svg")]);

    expect(icons).toHaveLength(2);
    for (const icon of icons) expect(icon).toHaveClass("[@media(hover:none)]:opacity-100");
  });

  it("no bloco curto, o procedimento entra no nome acessível e no title; no bloco de uma hora ou mais não há title", () => {
    renderWithProviders(
      <AgendaGrid
        date={DAY}
        appointments={[
          appointment({ id: "curto", scheduled_at: "2026-10-08T12:00:00Z", duration_minutes: 30, patient_name: "Ana Lima", procedure_name: "Limpeza de pele" }),
          appointment({ id: "longo", scheduled_at: "2026-10-08T16:00:00Z", duration_minutes: 60, patient_name: "Carla Dias", procedure_name: "Peeling" }),
        ]}
        professionals={[PROFESSIONAL]}
        onSelectAppointment={jest.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "09:00 Pendente Ana Lima, Limpeza de pele" })).toHaveAttribute(
      "title",
      "09:00 · Ana Lima · Limpeza de pele",
    );
    expect(screen.getByRole("button", { name: "13:00 Pendente Carla Dias, Peeling" })).not.toHaveAttribute("title");
  });

  it.each(["scheduled", "cancelled"] as const)("sem permissão de criar, nenhuma célula é botão de criar e o bloco %s continua clicável", (status) => {
    renderWithProviders(
      <AgendaGrid
        date={DAY}
        appointments={[{ ...twoHoursAtNine, status }]}
        professionals={[PROFESSIONAL]}
        onSelectAppointment={jest.fn()}
      />,
    );

    expect(screen.queryAllByRole("button", { name: /Criar agendamento/ })).toHaveLength(0);
    expect(screen.getByRole("button", { name: /^09:00 .* Ana Lima$/ })).toBeInTheDocument();
  });
});

describe("AgendaWeekGrid", () => {
  it("mostra o bloco no dia dele e só deixa de oferecer criar na hora de início, naquele dia", () => {
    renderWithProviders(
      <AgendaWeekGrid
        days={[DAY, "2026-10-09"]}
        today={DAY}
        appointments={[twoHoursAtNine]}
        onSelectSlot={jest.fn()}
        onSelectAppointment={jest.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "09:00 Pendente Ana Lima" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: `Criar agendamento em ${DAY} às 09:00` })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: `Criar agendamento em ${DAY} às 10:00` })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: `Criar agendamento em ${DAY} às 11:00` })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Criar agendamento em 2026-10-09 às 10:00" })).toBeInTheDocument();
  });
});
