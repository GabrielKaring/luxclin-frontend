import { HALF_HOUR_PATTERN, TIME_OPTIONS } from "./clinic-schedule";

describe("horários de meia em meia hora", () => {
  test("as opções vão de 00:00 a 23:30 e todas passam no padrão, que recusa hora inexistente e minuto quebrado", () => {
    expect(TIME_OPTIONS).toHaveLength(48);
    expect(TIME_OPTIONS[0]).toBe("00:00");
    expect(TIME_OPTIONS.at(-1)).toBe("23:30");
    expect(TIME_OPTIONS.every((time) => HALF_HOUR_PATTERN.test(time))).toBe(true);

    expect(HALF_HOUR_PATTERN.test("24:00")).toBe(false);
    expect(HALF_HOUR_PATTERN.test("10:15")).toBe(false);
    expect(HALF_HOUR_PATTERN.test("9:30")).toBe(false);
  });
});
