import type { ClinicBusinessHour } from "@/shared/types/clinic";
import { copyTargets, toFormDays, toPayloadDays } from "./businessHours";

describe("horário de funcionamento", () => {
  test("toFormDays preenche os sete dias, com o dia ausente fechado", () => {
    const days = toFormDays([
      { weekday: 1, is_open: true, opening_time: "09:00", closing_time: "18:00" } as ClinicBusinessHour,
    ]);

    expect(days.map((day) => day.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(days[1]).toEqual({ weekday: 1, is_open: true, opening_time: "09:00", closing_time: "18:00" });
    expect(days[2]).toEqual({ weekday: 2, is_open: false, opening_time: null, closing_time: null });
  });

  test("toPayloadDays apaga os horários de dia fechado e mantém os de dia aberto", () => {
    expect(
      toPayloadDays([
        { weekday: 0, is_open: false, opening_time: "09:00", closing_time: "12:00" },
        { weekday: 1, is_open: true, opening_time: "09:00", closing_time: "18:00" },
      ]),
    ).toEqual([
      { weekday: 0, is_open: false, opening_time: null, closing_time: null },
      { weekday: 1, is_open: true, opening_time: "09:00", closing_time: "18:00" },
    ]);
  });

  test("copyTargets copia só para dias úteis e nunca para o dia de origem", () => {
    expect(copyTargets(toFormDays(undefined), 1)).toEqual([2, 3, 4, 5]);
  });
});
