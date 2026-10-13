import type { BillingSubscription, ClinicAccess, ClinicAccessStatus } from "@/shared/types/billing";
import { periodDetails, subscriptionSituation } from "./period";

const CLINIC_TIMEZONE = "America/Sao_Paulo";
const TRIAL_ENDS_AT = "2026-10-20T02:00:00Z";
const DELETION_AT = "2026-10-25T02:00:00Z";
const PERIOD_END = "2026-11-10T02:00:00Z";
const GRACE_ENDS_AT = "2026-11-17T02:00:00Z";
const BLOCKED_AT = "2026-12-17T02:00:00Z";

interface Situation {
  status: ClinicAccessStatus;
  cancelAtPeriodEnd?: boolean;
  currentPeriodEnd?: string | null;
}

function subscription({ status, cancelAtPeriodEnd = false, currentPeriodEnd = PERIOD_END }: Situation): BillingSubscription {
  return {
    plan: "profissional",
    interval: "monthly",
    status,
    currentPeriodEnd,
    cancelAtPeriodEnd,
    scheduledChange: null,
    payments: [],
    pendingCheckout: null,
  };
}

function access(status: ClinicAccessStatus, overrides: Partial<ClinicAccess> = {}): ClinicAccess {
  return {
    status,
    trialEndsAt: TRIAL_ENDS_AT,
    deletionAt: DELETION_AT,
    currentPeriodEnd: PERIOD_END,
    graceEndsAt: GRACE_ENDS_AT,
    blockedAt: BLOCKED_AT,
    ...overrides,
  };
}

describe("periodDetails", () => {
  it.each([
    {
      caso: "em teste",
      situation: { status: "trial" },
      expected: [{ term: "Teste até", value: "19/10/2026" }],
    },
    {
      caso: "com o teste encerrado",
      situation: { status: "trial_expired" },
      expected: [{ term: "Teste encerrado; dados eliminados em", value: "24/10/2026" }],
    },
    {
      caso: "ativa",
      situation: { status: "active" },
      expected: [{ term: "Acesso pago até", value: "09/11/2026" }],
    },
    {
      caso: "ativa com cancelamento agendado",
      situation: { status: "active", cancelAtPeriodEnd: true },
      expected: [{ term: "Cancelada, acesso até", value: "09/11/2026" }],
    },
    {
      caso: "ativa sem fim de período (manual ou legado)",
      situation: { status: "active", currentPeriodEnd: null },
      expected: [],
    },
    {
      caso: "com pagamento pendente",
      situation: { status: "past_due" },
      expected: [
        { term: "Pagamento pendente desde", value: "09/11/2026" },
        { term: "Acesso total até", value: "16/11/2026" },
      ],
    },
    {
      caso: "suspensa",
      situation: { status: "suspended" },
      expected: [
        { term: "Pagamento pendente desde", value: "09/11/2026" },
        { term: "Bloqueio em", value: "16/12/2026" },
      ],
    },
    {
      caso: "cancelada, que mantém o cancelamento no fim do período marcado",
      situation: { status: "canceled", cancelAtPeriodEnd: true },
      expected: [
        { term: "Acesso pago até", value: "09/11/2026" },
        { term: "Bloqueio em", value: "16/12/2026" },
      ],
    },
    {
      caso: "bloqueada",
      situation: { status: "blocked", cancelAtPeriodEnd: true },
      expected: [{ term: "Bloqueada desde", value: "16/12/2026" }],
    },
  ] as { caso: string; situation: Situation; expected: unknown }[])(
    "rotula as datas da clínica $caso no fuso da clínica, com as datas da régua vindas do acesso",
    ({ situation, expected }) => {
      const current = subscription(situation);

      expect(periodDetails(subscriptionSituation(current, access(situation.status)), CLINIC_TIMEZONE)).toEqual(expected);
    },
  );

  it("omite a data que o acesso não trouxe e mantém a que veio", () => {
    const pastDue = subscriptionSituation(subscription({ status: "past_due" }), access("past_due", { graceEndsAt: null }));
    const trialWithoutAccess = subscriptionSituation(subscription({ status: "trial", currentPeriodEnd: null }), null);

    expect(periodDetails(pastDue, CLINIC_TIMEZONE)).toEqual([{ term: "Pagamento pendente desde", value: "09/11/2026" }]);
    expect(periodDetails(trialWithoutAccess, CLINIC_TIMEZONE)).toEqual([]);
  });
});
