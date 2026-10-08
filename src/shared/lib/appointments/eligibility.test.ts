import { appointment } from "../../../../tests/support/factories";
import { needsReview } from "./eligibility";

describe("needsReview", () => {
  test("pede revisão só quando há motivo e o agendamento ainda está aberto", () => {
    expect(needsReview(appointment({ status: "scheduled", review_reason: "Sala desativada" }))).toBe(true);
    expect(needsReview(appointment({ status: "confirmed", review_reason: "Sala desativada" }))).toBe(true);
    expect(needsReview(appointment({ status: "completed", review_reason: "Sala desativada" }))).toBe(false);
    expect(needsReview(appointment({ status: "scheduled" }))).toBe(false);
  });
});
