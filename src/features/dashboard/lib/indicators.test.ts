import type { DashboardComparison } from "@/shared/types/dashboard";
import { occupancySub, pendingDelta } from "./indicators";

describe("indicadores do dia", () => {
  test("variação de pendentes some sem comparação e é a diferença para os agendados do dia comparado", () => {
    const comparison = {
      date: "2026-10-07",
      total: 6,
      by_status: { scheduled: 4, confirmed: 2, in_progress: 0, completed: 0, cancelled: 0, no_show: 0 },
      delta: 0,
      delta_percent: null,
    } satisfies DashboardComparison;

    expect(pendingDelta(3, null)).toBeUndefined();
    expect(pendingDelta(3, comparison)).toEqual({ label: "−1", dir: "down" });
  });

  test("ocupação sem taxa é clínica fechada hoje; com taxa, conta as salas no singular ou plural", () => {
    const occupancy = { busy_minutes: 0, available_minutes: 0, comparison: null };
    const room = { id: "r1", name: "Sala 1", rate: 10, busy_minutes: 10 };

    expect(occupancySub({ ...occupancy, rate: null, rooms: [] })).toBe("Fechada hoje");
    expect(occupancySub({ ...occupancy, rate: 10, rooms: [room] })).toBe("1 sala");
    expect(occupancySub({ ...occupancy, rate: 10, rooms: [room, { ...room, id: "r2" }] })).toBe("2 salas");
  });
});
