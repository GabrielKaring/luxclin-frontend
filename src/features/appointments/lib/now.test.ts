import { agendaNow, nowPosition } from "./now";

const SAO_PAULO = "America/Sao_Paulo";
const BUSINESS_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

describe("agendaNow", () => {
  it("às 21:30 de 22/10 em São Paulo, já 23/10 em UTC, o dia, o minuto e a hora são os da clínica", () => {
    expect(agendaNow(Date.parse("2026-10-23T00:30:00Z"), SAO_PAULO)).toEqual({
      day: "2026-10-22",
      minute: 21 * 60 + 30,
      label: "21:30",
    });
  });
});

describe("nowPosition", () => {
  it("põe a linha na hora da clínica e no minuto dentro dela, contando a partir da primeira hora da janela", () => {
    const now = agendaNow(Date.parse("2026-10-22T12:45:00Z"), SAO_PAULO);

    expect(nowPosition(now, BUSINESS_HOURS)).toEqual({ row: 1, offset: 45 });
  });

  it.each([
    ["antes da primeira hora", "2026-10-22T10:59:00Z"],
    ["a partir do fim da última hora", "2026-10-22T22:00:00Z"],
  ])("%s da janela não há linha", (_when, instant) => {
    expect(nowPosition(agendaNow(Date.parse(instant), SAO_PAULO), BUSINESS_HOURS)).toBeNull();
  });

  it("sem hora na janela não há linha", () => {
    expect(nowPosition(agendaNow(Date.parse("2026-10-22T12:45:00Z"), SAO_PAULO), [])).toBeNull();
  });
});
