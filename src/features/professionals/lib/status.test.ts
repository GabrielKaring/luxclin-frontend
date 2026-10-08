import type { Professional } from "@/shared/types/professional";
import { canChangeActive, professionalStatus } from "./status";

function professional(overrides: Partial<Professional> = {}): Professional {
  return {
    id: "p1",
    name: "Ana",
    email: "ana@clinica.com",
    is_owner: false,
    is_active: true,
    pending_activation: false,
    job_title: null,
    council_registration: null,
    specialties: [],
    procedure_ids: [],
    upcoming_appointments_count: 0,
    current_absence: null,
    next_absence: null,
    ...overrides,
  };
}

const absence = { id: "x1", starts_at: "2026-10-08T03:00:00Z", ends_at: "2026-10-11T03:00:00Z", reason: null };

describe("professionalStatus", () => {
  test("inativo vence ausência, ausência vence convite pendente e convite pendente vence ativo", () => {
    expect(professionalStatus(professional({ is_active: false, current_absence: absence })).label).toBe("Inativo");
    expect(
      professionalStatus(professional({ current_absence: absence, pending_activation: true }), "America/Sao_Paulo").label,
    ).toBe("Em ausência até 10/10");
    expect(professionalStatus(professional({ pending_activation: true })).label).toBe("Convite pendente");
    expect(professionalStatus(professional()).label).toBe("Ativo");
  });
});

describe("canChangeActive", () => {
  test("ninguém ativa ou desativa o dono nem a si mesmo, com e-mail comparado sem caixa e espaços", () => {
    expect(canChangeActive(professional(), "outra@clinica.com")).toBe(true);
    expect(canChangeActive(professional({ is_owner: true }), "outra@clinica.com")).toBe(false);
    expect(canChangeActive(professional(), "  ANA@clinica.com ")).toBe(false);
  });
});
