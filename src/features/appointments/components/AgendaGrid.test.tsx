import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { appointment } from "../../../../tests/support/factories";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { AgendaGrid } from "./AgendaGrid";
import { AgendaWeekGrid } from "./AgendaWeekGrid";

const DAY = "2026-10-08";
const OTHER_DAY = "2026-10-01";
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
        today={OTHER_DAY}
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
        today={OTHER_DAY}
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
        today={OTHER_DAY}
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
        today={OTHER_DAY}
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
        today={OTHER_DAY}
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

describe("hoje e a linha de agora, no fuso da clínica", () => {
  const AT_NINE_THIRTY_IN_SAO_PAULO = new Date("2026-10-08T12:30:00Z");

  function nowLines(container: HTMLElement) {
    return [...container.querySelectorAll('[aria-hidden="true"][style]')].filter((el) => el.textContent === "");
  }

  afterEach(() => {
    jest.useRealTimers();
  });

  it("no dia de hoje marca a coluna como hoje e mostra a linha com a hora da clínica, que anda sem recarregar e não tira o clique do bloco", async () => {
    jest.useFakeTimers({ now: AT_NINE_THIRTY_IN_SAO_PAULO, advanceTimers: true });
    const onSelectAppointment = jest.fn();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    const { container } = renderWithProviders(
      <AgendaGrid
        date={DAY}
        today={DAY}
        appointments={[twoHoursAtNine]}
        professionals={[PROFESSIONAL]}
        onSelectAppointment={onSelectAppointment}
      />,
    );

    expect(screen.getByText("Hoje")).toHaveAttribute("aria-current", "date");
    expect(screen.getByText("09:30")).toBeInTheDocument();
    expect(nowLines(container)).toHaveLength(1);

    act(() => jest.advanceTimersByTime(60_000));
    expect(screen.getByText("09:31")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "09:00 Pendente Ana Lima" }));
    expect(onSelectAppointment).toHaveBeenCalledWith(twoHoursAtNine);
  });

  it("na semana que contém hoje, só o dia de hoje fica marcado e a linha aparece", () => {
    jest.useFakeTimers({ now: AT_NINE_THIRTY_IN_SAO_PAULO });

    const { container } = renderWithProviders(
      <AgendaWeekGrid days={[DAY, "2026-10-09"]} today={DAY} appointments={[]} onSelectAppointment={jest.fn()} />,
    );

    const current = container.querySelectorAll('[aria-current="date"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent("8");
    expect(screen.getByText("09:30")).toBeInTheDocument();
    expect(nowLines(container)).toHaveLength(1);
  });

  it("na semana aberta, a marca de hoje passa para o dia seguinte na virada da meia-noite da clínica", () => {
    jest.useFakeTimers({ now: new Date("2026-10-09T02:59:50Z") });

    const { container } = renderWithProviders(
      <AgendaWeekGrid days={[DAY, "2026-10-09"]} today={DAY} appointments={[]} onSelectAppointment={jest.fn()} />,
    );
    expect(container.querySelector('[aria-current="date"]')).toHaveTextContent("8");

    act(() => jest.advanceTimersByTime(30_000));

    const current = container.querySelectorAll('[aria-current="date"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent("9");
  });

  it.each([
    [
      "no dia",
      () => <AgendaGrid date={DAY} today="2026-10-07" appointments={[]} professionals={[PROFESSIONAL]} onSelectAppointment={jest.fn()} />,
    ],
    [
      "na semana",
      () => <AgendaWeekGrid days={["2026-10-12", "2026-10-13"]} today="2026-10-07" appointments={[]} onSelectAppointment={jest.fn()} />,
    ],
  ])("%s que não contém hoje não há marca de hoje nem linha de agora", (_where, grid) => {
    jest.useFakeTimers({ now: new Date("2026-10-07T12:30:00Z") });

    const { container } = renderWithProviders(grid());

    expect(container.querySelector('[aria-current="date"]')).toBeNull();
    expect(screen.queryByText("09:30")).not.toBeInTheDocument();
    expect(nowLines(container)).toHaveLength(0);
  });
});

describe("marcador de lembrete não enviado na agenda", () => {
  const notSent = { ...twoHoursAtNine, reminder: { status: "not_sent", reason: "quota_exhausted" } } as const;

  it.each([
    [
      "no dia",
      () => <AgendaGrid date={DAY} today={OTHER_DAY} appointments={[notSent]} professionals={[PROFESSIONAL]} onSelectAppointment={jest.fn()} />,
    ],
    [
      "na semana",
      () => <AgendaWeekGrid days={[DAY, "2026-10-09"]} today={OTHER_DAY} appointments={[notSent]} onSelectAppointment={jest.fn()} />,
    ],
  ])("%s, o bloco anuncia Lembrete não enviado no nome acessível e o cartão mostra o marcador", (_where, grid) => {
    renderWithProviders(grid());

    expect(screen.getByRole("button", { name: /^09:00 Pendente .*Lembrete não enviado.* Ana Lima/ })).toBeInTheDocument();
    expect(screen.getAllByText("Lembrete não enviado")).toHaveLength(2);
  });

  it("sem lembrete, na fila ou enviado, nenhum bloco nem cartão mostra o marcador", () => {
    const appointments = [
      { ...twoHoursAtNine, id: "sem", reminder: null },
      { ...twoHoursAtNine, id: "fila", scheduled_at: "2026-10-08T15:00:00Z", reminder: { status: "queued" } },
      { ...twoHoursAtNine, id: "enviado", scheduled_at: "2026-10-08T18:00:00Z", reminder: { status: "sent", sentAt: "2026-10-07T13:00:00Z" } },
    ] as const;

    renderWithProviders(
      <AgendaGrid date={DAY} today={OTHER_DAY} appointments={[...appointments]} professionals={[PROFESSIONAL]} onSelectAppointment={jest.fn()} />,
    );

    expect(screen.getAllByRole("button", { name: /Ana Lima/ }).length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText("Lembrete não enviado")).not.toBeInTheDocument();
  });
});
