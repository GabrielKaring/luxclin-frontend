import { appointment } from "../../../../tests/support/factories";
import { needsReview, reminderNotSent } from "./eligibility";

describe("needsReview", () => {
  test("pede revisão só quando há motivo e o agendamento ainda está aberto", () => {
    expect(needsReview(appointment({ status: "scheduled", review_reason: "Sala desativada" }))).toBe(true);
    expect(needsReview(appointment({ status: "confirmed", review_reason: "Sala desativada" }))).toBe(true);
    expect(needsReview(appointment({ status: "completed", review_reason: "Sala desativada" }))).toBe(false);
    expect(needsReview(appointment({ status: "scheduled" }))).toBe(false);
  });
});

describe("reminderNotSent", () => {
  const notSent = { status: "not_sent", reason: "quota_exhausted" } as const;

  it.each([
    ["scheduled", true],
    ["confirmed", true],
    ["in_progress", false],
    ["completed", false],
    ["cancelled", false],
    ["no_show", false],
  ] as const)("com o lembrete não enviado e o atendimento %s, o marcador aparece: %s", (status, expected) => {
    expect(reminderNotSent(appointment({ status, reminder: notSent }))).toBe(expected);
  });
});
