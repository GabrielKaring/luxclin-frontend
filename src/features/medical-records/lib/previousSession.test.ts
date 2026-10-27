import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { previousSession } from "./previousSession";

const OPEN_APPOINTMENT = "a-aberto";
const OPEN_SCHEDULED_AT = "2026-10-08T13:00:00Z";

function entry(id: string, appointmentId: string, date: string): TimelineEntry {
  return {
    id,
    appointment_id: appointmentId,
    date,
    procedure_name: "Peeling",
    professional_name: "Bia",
    notes_summary: null,
    notes: null,
    skin_observations: [],
    applied_products: [],
    status: "finalized",
  };
}

describe("previousSession", () => {
  it("escolhe a sessão mais recente antes do atendimento, ignorando o próprio atendimento e as sessões posteriores", () => {
    const later = entry("posterior", "a-posterior", "2026-10-20T13:00:00Z");
    const current = entry("atual", OPEN_APPOINTMENT, OPEN_SCHEDULED_AT);
    const older = entry("antiga", "a-antiga", "2026-08-01T13:00:00Z");
    const latestBefore = entry("anterior", "a-anterior", "2026-10-01T13:00:00Z");

    expect(previousSession([later, current, older, latestBefore], OPEN_APPOINTMENT, OPEN_SCHEDULED_AT)).toBe(
      latestBefore,
    );
  });

  it("não conta como anterior outra sessão no mesmo instante, mesmo com a data escrita em outro formato", () => {
    const sameInstant = entry("mesmo-horario", "a-outro", "2026-10-08T10:00:00.000000-03:00");

    expect(previousSession([sameInstant], OPEN_APPOINTMENT, OPEN_SCHEDULED_AT)).toBeNull();
  });

  it("ignora a sessão com data inválida e fica com a anterior válida", () => {
    const invalid = entry("invalida", "a-invalida", "data-quebrada");
    const valid = entry("valida", "a-valida", "2026-09-01T13:00:00Z");

    expect(previousSession([valid, invalid], OPEN_APPOINTMENT, OPEN_SCHEDULED_AT)).toBe(valid);
  });

  it("não aponta sessão anterior quando a data do atendimento é inválida", () => {
    const older = entry("antiga", "a-antiga", "2026-08-01T13:00:00Z");

    expect(previousSession([older], OPEN_APPOINTMENT, "data-quebrada")).toBeNull();
  });
});
