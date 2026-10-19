import type { ClinicBusinessHour } from "@/shared/types/clinic";
import { agendaHours } from "./hours";

function open(weekday: number, opening_time: string, closing_time: string): ClinicBusinessHour {
  return { weekday, is_open: true, opening_time, closing_time } as ClinicBusinessHour;
}

describe("agendaHours", () => {
  test("sem horário de funcionamento, a grade vai das 8h às 18h", () => {
    expect(agendaHours(undefined, [1])).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
  });

  test("usa o expediente dos dias exibidos, trata fechamento à meia-noite como 23h e estende a grade para hora ocupada fora dele", () => {
    const hours = [open(1, "09:00", "00:00"), open(2, "06:00", "12:00")];

    expect(agendaHours(hours, [1], [7])).toEqual([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
  });
});
