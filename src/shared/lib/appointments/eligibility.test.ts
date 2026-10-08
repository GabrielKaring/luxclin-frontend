import type { Appointment } from "@/shared/types/appointment";
import { needsReview } from "./eligibility";

function appointment(status: Appointment["status"], review_reason?: string): Appointment {
  return {
    id: "a1",
    patient_id: "c1",
    professional_id: "p1",
    procedure_id: "pr1",
    equipment_ids: [],
    scheduled_at: "2026-10-08T13:00:00Z",
    duration_minutes: 30,
    status,
    review_reason,
    created_at: "2026-10-01T10:00:00Z",
    updated_at: "2026-10-01T10:00:00Z",
  };
}

describe("needsReview", () => {
  test("pede revisão só quando há motivo e o agendamento ainda está aberto", () => {
    expect(needsReview(appointment("scheduled", "Sala desativada"))).toBe(true);
    expect(needsReview(appointment("confirmed", "Sala desativada"))).toBe(true);
    expect(needsReview(appointment("completed", "Sala desativada"))).toBe(false);
    expect(needsReview(appointment("scheduled"))).toBe(false);
  });
});
