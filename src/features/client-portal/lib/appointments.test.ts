import type { PortalAppointment } from "@/shared/types/portalAppointment";
import { canCancel, nextAppointment, normalizePortalAppointment } from "./appointments";

const NOW = new Date("2026-10-08T12:00:00.000Z");

function appointment(
  id: string,
  status: PortalAppointment["status"],
  starts_at: string,
  ends_at: string | null = null,
): PortalAppointment {
  return { id, status, starts_at, ends_at, price: null, procedure: null, professional: null };
}

describe("canCancel", () => {
  test("cancela agendamento aberto com 24 horas ou mais de antecedência", () => {
    expect(canCancel(appointment("a", "scheduled", "2026-10-09T12:00:00.000Z"), NOW)).toBe(true);
    expect(canCancel(appointment("a", "confirmed", "2026-10-09T11:59:00.000Z"), NOW)).toBe(false);
    expect(canCancel(appointment("a", "cancelled", "2026-10-20T12:00:00.000Z"), NOW)).toBe(false);
  });
});

describe("nextAppointment", () => {
  test("é o mais cedo entre os de pé que ainda não terminaram, contando o que está em andamento", () => {
    const appointments = [
      appointment("depois", "confirmed", "2026-10-10T12:00:00.000Z"),
      appointment("cancelado", "cancelled", "2026-10-08T13:00:00.000Z"),
      appointment("terminado", "scheduled", "2026-10-08T10:00:00.000Z", "2026-10-08T11:00:00.000Z"),
      appointment("agora", "in_progress", "2026-10-08T11:30:00.000Z", "2026-10-08T12:30:00.000Z"),
    ];

    expect(nextAppointment(appointments, NOW)?.id).toBe("agora");
    expect(nextAppointment([appointments[1], appointments[2]], NOW)).toBeUndefined();
  });
});

describe("normalizePortalAppointment", () => {
  test("relações e duração ausentes viram null", () => {
    expect(
      normalizePortalAppointment({
        id: "a1",
        status: "pending",
        starts_at: "2026-10-08T12:00:00Z",
        ends_at: null,
        price: null,
        procedure: { id: "pr1", name: "Limpeza" },
      }),
    ).toEqual({
      id: "a1",
      status: "scheduled",
      starts_at: "2026-10-08T12:00:00Z",
      ends_at: null,
      price: null,
      procedure: { id: "pr1", name: "Limpeza", duration_minutes: null },
      professional: null,
    });
  });
});
