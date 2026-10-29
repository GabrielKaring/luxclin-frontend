import {
  calendarDate,
  formatTime,
  hourAt,
  instantAt,
  maskDisplayDate,
  monthYearLabel,
  parseDisplayDate,
  relativeTimeLabel,
  shiftCalendarDate,
  startOfWeek,
  todayDate,
  weekDays,
  withinNextHours,
} from "./datetime";

const SAO_PAULO = "America/Sao_Paulo";
const NINE_THIRTY_PM_IN_SAO_PAULO = "2026-10-08T00:30:00Z";

afterEach(() => {
  jest.useRealTimers();
});

describe("fuso da clínica", () => {
  test("calendarDate dá a data na clínica, que às 21h30 de São Paulo ainda é o dia anterior ao de UTC", () => {
    expect(calendarDate(NINE_THIRTY_PM_IN_SAO_PAULO, SAO_PAULO)).toBe("2026-10-07");
    expect(calendarDate(NINE_THIRTY_PM_IN_SAO_PAULO, "Mars/Base")).toBe("2026-10-08");
    expect(calendarDate("2026-10-08", SAO_PAULO)).toBe("2026-10-08");
  });

  test("hourAt e formatTime dão a hora de parede da clínica", () => {
    expect(hourAt(NINE_THIRTY_PM_IN_SAO_PAULO, SAO_PAULO)).toBe(21);
    expect(formatTime(NINE_THIRTY_PM_IN_SAO_PAULO, SAO_PAULO)).toBe("21:30");
  });

  test("instantAt converte data e hora da clínica no instante UTC, atravessando a virada do dia", () => {
    expect(instantAt("2026-10-07", "21:30", SAO_PAULO)).toBe("2026-10-08T00:30:00.000Z");
  });

  test("todayDate usa o relógio e o fuso da clínica", () => {
    jest.useFakeTimers().setSystemTime(new Date(NINE_THIRTY_PM_IN_SAO_PAULO));

    expect(todayDate(SAO_PAULO)).toBe("2026-10-07");
  });

  test("monthYearLabel abrevia o mês sem ponto e em minúsculas", () => {
    expect(monthYearLabel("2026-10-08T12:00:00Z", SAO_PAULO)).toBe("out/2026");
  });
});

describe("datas de calendário", () => {
  test("a semana começa na segunda e o domingo pertence à semana anterior", () => {
    expect(startOfWeek("2026-10-11")).toBe("2026-10-05");
    expect(weekDays("2026-10-08")).toEqual([
      "2026-10-05",
      "2026-10-06",
      "2026-10-07",
      "2026-10-08",
      "2026-10-09",
      "2026-10-10",
      "2026-10-11",
    ]);
    expect(startOfWeek("08/10/2026")).toBe("08/10/2026");
  });

  test("shiftCalendarDate atravessa o mês e devolve igual a data fora do formato", () => {
    expect(shiftCalendarDate("2026-10-31", 1)).toBe("2026-11-01");
    expect(shiftCalendarDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftCalendarDate("08/10/2026", 1)).toBe("08/10/2026");
  });
});

describe("data digitada em dd/mm/aaaa", () => {
  test("maskDisplayDate põe as barras conforme os dígitos chegam, descarta o que não é dígito e para em oito dígitos", () => {
    expect(maskDisplayDate("0")).toBe("0");
    expect(maskDisplayDate("081")).toBe("08/1");
    expect(maskDisplayDate("08/10/2")).toBe("08/10/2");
    expect(maskDisplayDate("08a10b2026")).toBe("08/10/2026");
    expect(maskDisplayDate("081020261")).toBe("08/10/2026");
    expect(maskDisplayDate("")).toBe("");
  });

  test("parseDisplayDate devolve YYYY-MM-DD só para data completa que existe no calendário", () => {
    expect(parseDisplayDate("08/10/2026")).toBe("2026-10-08");
    expect(parseDisplayDate("29/02/2028")).toBe("2028-02-29");
    expect(parseDisplayDate("29/02/2027")).toBeUndefined();
    expect(parseDisplayDate("31/02/2026")).toBeUndefined();
    expect(parseDisplayDate("31/04/2026")).toBeUndefined();
    expect(parseDisplayDate("00/10/2026")).toBeUndefined();
    expect(parseDisplayDate("08/13/2026")).toBeUndefined();
    expect(parseDisplayDate("08/10/202")).toBeUndefined();
  });

  test("parseDisplayDate recusa ano antes de 1900 e aceita a partir dele", () => {
    expect(parseDisplayDate("31/12/1899")).toBeUndefined();
    expect(parseDisplayDate("01/01/0026")).toBeUndefined();
    expect(parseDisplayDate("01/01/1900")).toBe("1900-01-01");
  });
});

describe("tempo relativo", () => {
  const NOW = Date.parse("2026-10-08T12:00:00Z");

  test("relativeTimeLabel diz agora abaixo de um minuto e usa a maior unidade inteira acima", () => {
    expect(relativeTimeLabel("2026-10-08T11:59:30Z", NOW)).toBe("agora");
    expect(relativeTimeLabel("2026-10-08T11:58:00Z", NOW)).toBe("há 2 min");
    expect(relativeTimeLabel("2026-10-08T09:30:00Z", NOW)).toBe("há 2 h");
    expect(relativeTimeLabel("2026-10-06T11:00:00Z", NOW)).toBe("há 2 dias");
    expect(relativeTimeLabel("lixo", NOW)).toBe("");
  });

  test("withinNextHours inclui o limite exato e exclui o segundo seguinte", () => {
    expect(withinNextHours("2026-10-08T14:00:00Z", 2, NOW)).toBe(true);
    expect(withinNextHours("2026-10-08T14:00:01Z", 2, NOW)).toBe(false);
    expect(withinNextHours("2026-10-08T11:59:59Z", 2, NOW)).toBe(false);
    expect(withinNextHours("lixo", 2, NOW)).toBe(false);
  });
});
