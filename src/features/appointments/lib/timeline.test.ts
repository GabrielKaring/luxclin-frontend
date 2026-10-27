import type { Appointment } from "@/shared/types/appointment";
import { appointment } from "../../../../tests/support/factories";
import { agendaTimeline, blockDensity, type PlacedAppointment } from "./timeline";

const CLINIC_ZONE = "America/Sao_Paulo";
const DAY = "2026-10-08";
const NEXT_DAY = "2026-10-09";

function at(clinicTime: string, minutes: number, overrides: Partial<Appointment> = {}): Appointment {
  const [hour, minute] = clinicTime.split(":").map(Number);
  const utc = new Date(Date.UTC(2026, 9, 8, hour + 3, minute));

  return appointment({
    id: clinicTime,
    scheduled_at: utc.toISOString(),
    duration_minutes: minutes,
    ...overrides,
  });
}

function placedIn(timeline: ReturnType<typeof agendaTimeline>, key: string): Map<string, PlacedAppointment> {
  const layout = timeline.columns.get(key);
  const placed = [...(layout?.byRow.values() ?? [])].flat();

  return new Map(placed.map((item) => [item.appointment.id, item]));
}

function layoutOf(appointments: Appointment[]) {
  const timeline = agendaTimeline([{ key: "p1", day: DAY, appointments }], undefined, CLINIC_ZONE, {
    blocking: "covered",
  });

  return { hours: timeline.hours, placed: placedIn(timeline, "p1") };
}

function expectNoBlockCoversAnother(placed: Iterable<PlacedAppointment>) {
  const items = [...placed];

  for (const a of items) {
    expect(a.lane).toBeLessThan(a.lanes);
    for (const b of items) {
      const overlap = a !== b && a.top < b.top + b.height && b.top < a.top + a.height;
      if (overlap) expect(a.lane).not.toBe(b.lane);
    }
  }
}

describe("agendaTimeline", () => {
  it("posiciona o bloco pelo horário no fuso da clínica e dá ao de 120 min o dobro da altura do de 60 min", () => {
    const { hours, placed } = layoutOf([at("09:00", 60), at("11:00", 120)]);

    expect(hours[0]).toBe(8);
    expect(placed.get("09:00")).toMatchObject({ top: 60, height: 60, lanes: 1 });
    expect(placed.get("11:00")).toMatchObject({ top: 180, height: 120, lanes: 1 });
  });

  it.each([
    { when: "o fim informado vence a duração", ends: 90, minutes: 30, height: 90 },
    { when: "o fim anterior ao início é ignorado e vale a duração", ends: -60, minutes: 75, height: 75 },
    { when: "sem fim e com duração zero, vale a altura mínima de 30 min", ends: null, minutes: 0, height: 30 },
  ])("$when", ({ ends, minutes, height }) => {
    const start = at("09:00", minutes);
    const endsAt = ends === null ? undefined : new Date(Date.parse(start.scheduled_at) + ends * 60_000).toISOString();

    const { placed } = layoutOf([{ ...start, ends_at: endsAt }]);

    expect(placed.get("09:00")?.height).toBe(height);
  });

  it("põe três sobrepostos em faixas distintas e o encadeado divide a coluna com o grupo, sem afetar o isolado", () => {
    const { placed } = layoutOf([
      at("09:00", 60),
      at("09:15", 60),
      at("09:30", 30),
      at("10:00", 30),
      at("13:00", 60),
    ]);
    const group = ["09:00", "09:15", "09:30", "10:00"].map((id) => placed.get(id)!);

    expect(new Set(group.slice(0, 3).map((item) => item.lane)).size).toBe(3);
    expect(group.map((item) => item.lanes)).toEqual([3, 3, 3, 3]);
    expect(placed.get("13:00")).toMatchObject({ lane: 0, lanes: 1 });
    expectNoBlockCoversAnother(placed.values());
  });

  it("dois de 15 min colados ficam lado a lado, porque cada um ocupa a altura mínima", () => {
    const { placed } = layoutOf([at("09:00", 15), at("09:15", 15)]);

    expect(placed.get("09:00")).toMatchObject({ height: 30, lanes: 2 });
    expect(placed.get("09:15")).toMatchObject({ height: 30, lanes: 2 });
    expectNoBlockCoversAnother(placed.values());
  });

  it("o cancelado continua ocupando a própria faixa ao lado do novo agendamento no mesmo horário", () => {
    const { placed } = layoutOf([
      at("09:00", 60, { id: "cancelado", status: "cancelled" }),
      at("09:00", 60, { id: "novo" }),
    ]);

    expect(placed.get("cancelado")?.lanes).toBe(2);
    expect(placed.get("novo")?.lanes).toBe(2);
    expect(placed.get("cancelado")?.lane).not.toBe(placed.get("novo")?.lane);
  });

  it("estende a grade para o início antes da abertura e até a hora do fim do atendimento que passa do fechamento", () => {
    const { hours, placed } = layoutOf([at("06:30", 60), at("17:00", 180)]);

    expect(hours[0]).toBe(6);
    expect(hours.at(-1)).toBe(19);
    expect(placed.get("06:30")).toMatchObject({ top: 30, height: 60 });
    expect(placed.get("17:00")).toMatchObject({ top: 660, height: 180 });
  });

  it.each([
    { blocking: "covered", blockedHours: [9, 10], sharedHours: [13, 14] },
    { blocking: "start", blockedHours: [9], sharedHours: [10, 13, 14] },
  ] as const)("com bloqueio $blocking, bloqueiam criar as horas $blockedHours, as horas com bloco que ainda criam são $sharedHours e a hora livre não entra em nenhuma", ({ blocking, blockedHours, sharedHours }) => {
    const timeline = agendaTimeline(
      [{ key: "p1", day: DAY, appointments: [at("09:00", 120), at("13:00", 120, { id: "cancelado", status: "cancelled" })] }],
      undefined,
      CLINIC_ZONE,
      { blocking },
    );
    const layout = timeline.columns.get("p1");
    const hoursOf = (rows: ReadonlySet<number> | undefined) =>
      [...(rows ?? [])].map((row) => timeline.hours[row]).sort((a, b) => a - b);

    expect(hoursOf(layout?.blockedRows)).toEqual(blockedHours);
    expect(hoursOf(layout?.sharedRows)).toEqual(sharedHours);
  });

  it("na semana, o atendimento que cruza a meia-noite vai até 24:00 no dia de início e continua às 00:00 no dia seguinte", () => {
    const timeline = agendaTimeline(
      [
        { key: DAY, day: DAY, appointments: [at("23:00", 120)] },
        { key: NEXT_DAY, day: NEXT_DAY, appointments: [at("23:00", 120)] },
        { key: "2026-10-10", day: "2026-10-10", appointments: [at("23:00", 120)] },
      ],
      undefined,
      CLINIC_ZONE,
      { blocking: "start" },
    );

    expect(timeline.hours[0]).toBe(0);
    expect(timeline.hours.at(-1)).toBe(23);
    expect(placedIn(timeline, DAY).get("23:00")).toMatchObject({ top: 23 * 60, height: 60 });
    expect(placedIn(timeline, NEXT_DAY).get("23:00")).toMatchObject({ top: 0, height: 60 });
    expect(placedIn(timeline, "2026-10-10").size).toBe(0);
  });

  it.each([
    { blocking: "start", blocksMidnight: false },
    { blocking: "covered", blocksMidnight: true },
  ] as const)("com bloqueio $blocking, a continuação do atendimento que cruzou a meia-noite bloqueia criar às 00:00: $blocksMidnight", ({ blocking, blocksMidnight }) => {
    const timeline = agendaTimeline(
      [{ key: NEXT_DAY, day: NEXT_DAY, appointments: [at("23:00", 120)] }],
      undefined,
      CLINIC_ZONE,
      { blocking },
    );
    const layout = timeline.columns.get(NEXT_DAY);
    const midnight = timeline.hours.indexOf(0);

    expect(placedIn(timeline, NEXT_DAY).get("23:00")).toMatchObject({ top: 0, continued: true });
    expect(layout?.blockedRows.has(midnight)).toBe(blocksMidnight);
    expect(layout?.sharedRows.has(midnight)).toBe(!blocksMidnight);
  });
});

describe("blockDensity", () => {
  it.each([
    { minutes: 44, density: "compact" },
    { minutes: 45, density: "short" },
    { minutes: 59, density: "short" },
    { minutes: 60, density: "full" },
  ])("com $minutes min o bloco é $density", ({ minutes, density }) => {
    expect(blockDensity(minutes)).toBe(density);
  });
});
