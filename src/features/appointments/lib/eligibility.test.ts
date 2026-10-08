import type { Appointment } from "@/shared/types/appointment";
import { canConfirmPresence, canMarkNoShow } from "./eligibility";

const NOW = "2026-10-08T13:00:00.000Z";

function appointment(status: Appointment["status"], scheduled_at: string): Appointment {
  return {
    id: "a1",
    patient_id: "c1",
    professional_id: "p1",
    procedure_id: "pr1",
    equipment_ids: [],
    scheduled_at,
    duration_minutes: 30,
    status,
    created_at: "2026-10-01T10:00:00Z",
    updated_at: "2026-10-01T10:00:00Z",
  };
}

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(NOW));
});

afterEach(() => {
  jest.useRealTimers();
});

describe("ações de presença", () => {
  test("confirma presença só de agendamento ainda não confirmado e no futuro", () => {
    expect(canConfirmPresence(appointment("scheduled", "2026-10-08T13:00:01.000Z"))).toBe(true);
    expect(canConfirmPresence(appointment("scheduled", NOW))).toBe(false);
    expect(canConfirmPresence(appointment("confirmed", "2026-10-08T14:00:00.000Z"))).toBe(false);
  });

  test("marca falta só em agendamento aberto que já começou", () => {
    expect(canMarkNoShow(appointment("confirmed", NOW))).toBe(true);
    expect(canMarkNoShow(appointment("scheduled", "2026-10-08T13:00:01.000Z"))).toBe(false);
    expect(canMarkNoShow(appointment("in_progress", "2026-10-08T12:00:00.000Z"))).toBe(false);
  });
});
