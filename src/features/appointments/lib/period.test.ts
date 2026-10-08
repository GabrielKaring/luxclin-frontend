import { agendaPeriod, shiftPeriod } from "./period";

describe("agendaPeriod", () => {
  test("o mês ocupa só as semanas necessárias, começando na segunda", () => {
    const february = agendaPeriod("month", "2026-02-15");
    expect(february.days).toHaveLength(35);
    expect([february.first, february.last]).toEqual(["2026-01-26", "2026-03-01"]);

    const august = agendaPeriod("month", "2026-08-10");
    expect(august.days).toHaveLength(42);
    expect(august.last).toBe("2026-09-06");
  });

  test("semana que cruza meses nomeia os dois meses", () => {
    expect(agendaPeriod("week", "2026-10-29").label).toBe("Semana de 26 de outubro a 01 de novembro");
  });
});

describe("shiftPeriod", () => {
  test("navegar por mês vai ao dia 1 e cruza o ano; dia e semana andam 1 e 7 dias", () => {
    expect(shiftPeriod("month", "2026-01-31", -1)).toBe("2025-12-01");
    expect(shiftPeriod("month", "2026-12-15", 1)).toBe("2027-01-01");
    expect(shiftPeriod("week", "2026-10-29", 1)).toBe("2026-11-05");
    expect(shiftPeriod("day", "2026-10-31", 1)).toBe("2026-11-01");
  });
});
