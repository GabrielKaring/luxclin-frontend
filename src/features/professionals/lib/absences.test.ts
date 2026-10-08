import { absenceFormValues, absencePayload, absencePeriodLabel } from "./absences";

const SAO_PAULO = "America/Sao_Paulo";

const allDay = { id: "x1", starts_at: "2026-10-08T03:00:00Z", ends_at: "2026-10-11T03:00:00Z", reason: null };
const withHours = { id: "x2", starts_at: "2026-10-08T12:00:00Z", ends_at: "2026-10-08T15:30:00Z", reason: "Congresso" };

describe("absencePeriodLabel", () => {
  test("ausência de dia inteiro termina no dia anterior ao fim exclusivo, e de um dia só mostra uma data", () => {
    expect(absencePeriodLabel(allDay, SAO_PAULO)).toBe("08/10/2026 a 10/10/2026");
    expect(absencePeriodLabel({ ...allDay, ends_at: "2026-10-09T03:00:00Z" }, SAO_PAULO)).toBe("08/10/2026");
  });

  test("ausência com hora mostra data e hora da clínica nos dois lados", () => {
    expect(absencePeriodLabel(withHours, SAO_PAULO)).toBe("08/10/2026, 09:00 a 08/10/2026, 12:30");
  });
});

describe("absencePayload", () => {
  test("dia inteiro envia o dia seguinte ao último como fim, e motivo em branco vira null", () => {
    expect(
      absencePayload({ all_day: true, start_date: "2026-10-08", end_date: "2026-10-31", start_time: "", end_time: "", reason: "  " }),
    ).toEqual({ starts_at: "2026-10-08 00:00:00", ends_at: "2026-11-01 00:00:00", reason: null });
  });

  test("com hora envia data e hora informadas", () => {
    expect(
      absencePayload({ all_day: false, start_date: "2026-10-08", end_date: "2026-10-08", start_time: "09:00", end_time: "12:30", reason: "Congresso" }),
    ).toEqual({ starts_at: "2026-10-08 09:00:00", ends_at: "2026-10-08 12:30:00", reason: "Congresso" });
  });
});

describe("absenceFormValues", () => {
  test("sem ausência abre o formulário vazio de dia inteiro; com hora, preenche as horas no fuso da clínica", () => {
    expect(absenceFormValues(undefined, SAO_PAULO)).toEqual({
      all_day: true,
      start_date: "",
      end_date: "",
      start_time: "",
      end_time: "",
      reason: "",
    });
    expect(absenceFormValues(withHours, SAO_PAULO)).toEqual({
      all_day: false,
      start_date: "2026-10-08",
      end_date: "2026-10-08",
      start_time: "09:00",
      end_time: "12:30",
      reason: "Congresso",
    });
    expect(absenceFormValues(allDay, SAO_PAULO)).toMatchObject({ all_day: true, end_date: "2026-10-10" });
  });
});
