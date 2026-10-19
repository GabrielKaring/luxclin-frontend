import { isClosedPeriod, shiftPeriod } from "./period";

afterEach(() => {
  jest.useRealTimers();
});

describe("isClosedPeriod", () => {
  test("compara com o mês corrente da clínica, que às 21h30 do último dia em São Paulo ainda não virou", () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-11-01T00:30:00Z"));

    expect(isClosedPeriod("2026-09", "America/Sao_Paulo")).toBe(true);
    expect(isClosedPeriod("2026-10", "America/Sao_Paulo")).toBe(false);
  });
});

describe("shiftPeriod", () => {
  test("atravessa o ano nos dois sentidos", () => {
    expect(shiftPeriod("2026-01", -1)).toBe("2025-12");
    expect(shiftPeriod("2026-12", 1)).toBe("2027-01");
    expect(shiftPeriod("2026-10", -22)).toBe("2024-12");
  });
});
