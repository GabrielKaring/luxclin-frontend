import { expect, test } from "@playwright/test";
import {
  CANCEL_WINDOW_HOURS,
  canCancel,
  hoursUntilStart,
  isOpen,
  isUpcoming,
  nextAppointment,
  normalizePortalAppointment,
  type ApiPortalAppointment,
} from "@/features/client-portal/lib/appointments";
import { toAppointmentStatus } from "@/shared/types/appointment";
import type { PortalAppointment } from "@/shared/types/portalAppointment";
import { PORTAL_NOW } from "./stub/fixtures";



const NOW = new Date(PORTAL_NOW);

function hoursFromNow(hours: number): string {
  return new Date(NOW.getTime() + hours * 3_600_000).toISOString();
}

function appointment(overrides: Partial<PortalAppointment> = {}): PortalAppointment {
  return {
    id: "any",
    status: "confirmed",
    starts_at: hoursFromNow(48),
    ends_at: hoursFromNow(49),
    price: "150.00",
    procedure: { id: "p1", name: "Limpeza de Pele", duration_minutes: 60 },
    professional: { id: "pro1", name: "Dra. E2E" },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tradução do status vindo da API
// ---------------------------------------------------------------------------

test.describe("status da API no vocabulário da tela", () => {
  test("pending vira scheduled, os demais passam direto e o desconhecido não fica sem rótulo", async () => {
    expect.soft(toAppointmentStatus("pending")).toBe("scheduled");

    for (const status of ["confirmed", "in_progress", "completed", "cancelled", "no_show"]) {
      expect.soft(toAppointmentStatus(status), status).toBe(status);
    }

    // Uma grade nova no backend não pode deixar o agendamento sem status.
    for (const unknown of ["rescheduled", "", "PENDING", "no-show"]) {
      expect.soft(toAppointmentStatus(unknown), unknown).toBe("scheduled");
    }
  });
});

// ---------------------------------------------------------------------------
// Normalização do payload
// ---------------------------------------------------------------------------

test.describe("agendamento vindo da API", () => {
  test("payload completo mantém horário, preço e relações, com o status traduzido", async () => {
    const dto: ApiPortalAppointment = {
      id: "a1",
      status: "pending",
      starts_at: "2026-08-25T14:00:00-03:00",
      ends_at: "2026-08-25T15:00:00-03:00",
      price: "150.00",
      procedure: { id: "p1", name: "Limpeza de Pele", duration_minutes: 60 },
      professional: { id: "pro1", name: "Dra. E2E" },
    };

    expect(normalizePortalAppointment(dto)).toEqual({
      id: "a1",
      status: "scheduled",
      starts_at: "2026-08-25T14:00:00-03:00",
      ends_at: "2026-08-25T15:00:00-03:00",
      price: "150.00",
      procedure: { id: "p1", name: "Limpeza de Pele", duration_minutes: 60 },
      professional: { id: "pro1", name: "Dra. E2E" },
    });
  });

  test("o que o resource omite chega como ausência declarada, não como undefined", async () => {
    // O resource do backend não publica `duration_minutes` e esconde as
    // relações que não foram carregadas — o cancelamento responde assim.
    const semRelacoes = normalizePortalAppointment({
      id: "a2",
      status: "cancelled",
      starts_at: "2026-08-25T14:00:00-03:00",
      ends_at: null,
      price: null,
    });

    expect.soft(semRelacoes.procedure).toBeNull();
    expect.soft(semRelacoes.professional).toBeNull();
    expect.soft(semRelacoes.ends_at).toBeNull();
    expect.soft(semRelacoes.price).toBeNull();
    expect.soft(semRelacoes.status).toBe("cancelled");

    const semDuracao = normalizePortalAppointment({
      id: "a3",
      status: "confirmed",
      starts_at: "2026-08-25T14:00:00-03:00",
      ends_at: "2026-08-25T15:00:00-03:00",
      price: "80.00",
      procedure: { id: "p1", name: "Limpeza de Pele" },
      professional: null,
    });

    expect.soft(semDuracao.procedure).toEqual({
      id: "p1",
      name: "Limpeza de Pele",
      duration_minutes: null,
    });
    expect.soft(semDuracao.professional).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Janela de cancelamento
// ---------------------------------------------------------------------------

test.describe("quando o cliente pode cancelar sozinho", () => {
  test("a janela é de 24h e o limite exato ainda vale", async () => {
    expect.soft(CANCEL_WINDOW_HOURS).toBe(24);

    expect.soft(canCancel(appointment({ starts_at: hoursFromNow(24) }), NOW)).toBe(true);
    expect.soft(canCancel(appointment({ starts_at: hoursFromNow(24.5) }), NOW)).toBe(true);
    // Um minuto abaixo da janela já é caso de telefone.
    expect.soft(canCancel(appointment({ starts_at: hoursFromNow(23.99) }), NOW)).toBe(false);
    expect.soft(canCancel(appointment({ starts_at: hoursFromNow(-1) }), NOW)).toBe(false);

    expect.soft(hoursUntilStart(appointment({ starts_at: hoursFromNow(36) }), NOW)).toBe(36);
    expect.soft(hoursUntilStart(appointment({ starts_at: hoursFromNow(-2) }), NOW)).toBe(-2);
  });

  test("só agendamento ainda de pé é cancelável, por mais distante que esteja", async () => {
    const open: PortalAppointment["status"][] = ["scheduled", "confirmed"];
    const closed: PortalAppointment["status"][] = [
      "in_progress",
      "completed",
      "cancelled",
      "no_show",
    ];

    for (const status of open) {
      expect.soft(isOpen(appointment({ status })), status).toBe(true);
      expect.soft(canCancel(appointment({ status, starts_at: hoursFromNow(72) }), NOW), status).toBe(
        true
      );
    }

    for (const status of closed) {
      expect.soft(isOpen(appointment({ status })), status).toBe(false);
      expect.soft(canCancel(appointment({ status, starts_at: hoursFromNow(72) }), NOW), status).toBe(
        false
      );
    }
  });
});

// ---------------------------------------------------------------------------
// Próximo agendamento em destaque
// ---------------------------------------------------------------------------

test.describe("próximo agendamento do cliente", () => {
  test("é o mais próximo ainda de pé, mesmo com a lista fora de ordem", async () => {
    const distante = appointment({ id: "distante", starts_at: hoursFromNow(120) });
    const proximo = appointment({ id: "proximo", status: "scheduled", starts_at: hoursFromNow(5) });
    const passado = appointment({ id: "passado", starts_at: hoursFromNow(-5) });

    expect.soft(nextAppointment([distante, passado, proximo], NOW)?.id).toBe("proximo");
    expect.soft(isUpcoming(proximo, NOW)).toBe(true);
    expect.soft(isUpcoming(passado, NOW)).toBe(false);
  });

  test("agendamento cancelado ou já atendido nunca ocupa o destaque", async () => {
    const cancelado = appointment({
      id: "cancelado",
      status: "cancelled",
      starts_at: hoursFromNow(2),
    });
    const atendido = appointment({
      id: "atendido",
      status: "completed",
      starts_at: hoursFromNow(3),
    });
    const valido = appointment({ id: "valido", starts_at: hoursFromNow(30) });

    expect.soft(nextAppointment([cancelado, atendido, valido], NOW)?.id).toBe("valido");
    // Sem nada de pé no futuro, a home não tem o que destacar.
    expect.soft(nextAppointment([cancelado, atendido], NOW)).toBeUndefined();
    expect.soft(nextAppointment([], NOW)).toBeUndefined();
  });
});
