import { appointment } from "../../../../tests/support/factories";
import { canConfirmPresence, canMarkNoShow } from "./eligibility";

const NOW = "2026-10-08T13:00:00.000Z";

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(NOW));
});

afterEach(() => {
  jest.useRealTimers();
});

describe("ações de presença", () => {
  test("confirma presença só de agendamento ainda não confirmado e no futuro", () => {
    expect(canConfirmPresence(appointment({ status: "scheduled", scheduled_at: "2026-10-08T13:00:01.000Z" }))).toBe(true);
    expect(canConfirmPresence(appointment({ status: "scheduled", scheduled_at: NOW }))).toBe(false);
    expect(canConfirmPresence(appointment({ status: "confirmed", scheduled_at: "2026-10-08T14:00:00.000Z" }))).toBe(false);
  });

  test("marca falta só em agendamento aberto que já começou", () => {
    expect(canMarkNoShow(appointment({ status: "confirmed", scheduled_at: NOW }))).toBe(true);
    expect(canMarkNoShow(appointment({ status: "scheduled", scheduled_at: "2026-10-08T13:00:01.000Z" }))).toBe(false);
    expect(canMarkNoShow(appointment({ status: "in_progress", scheduled_at: "2026-10-08T12:00:00.000Z" }))).toBe(false);
  });
});
