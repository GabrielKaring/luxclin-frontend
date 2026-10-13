import type { BillingSubscription, ClinicAccess, ClinicAccessStatus } from "@/shared/types/billing";
import { periodDetails } from "./period";

const CLINIC_TIMEZONE = "America/Sao_Paulo";
const PERIOD_END = "2026-11-10T02:00:00Z";
const GRACE_ENDS_AT = "2026-11-20T02:00:00Z";
const BLOCKED_AT = "2026-12-10T02:00:00Z";

function subscription(status: ClinicAccessStatus, cancelAtPeriodEnd: boolean, currentPeriodEnd: string | null = PERIOD_END): BillingSubscription {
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

function access(status: ClinicAccessStatus): ClinicAccess {
  return {
    status,
    trialEndsAt: null,
    deletionAt: null,
    currentPeriodEnd: PERIOD_END,
    graceEndsAt: GRACE_ENDS_AT,
    blockedAt: BLOCKED_AT,
  };
}

describe("periodDetails", () => {
  it.each([
    {
      caso: "ativa",
      subscription: subscription("active", false),
      expected: [{ term: "Próxima cobrança", value: "09/11/2026" }],
    },
    {
      caso: "ativa com cancelamento no fim do período",
      subscription: subscription("active", true),
      expected: [{ term: "Acesso até", value: "09/11/2026" }],
    },
    {
      caso: "com pagamento pendente",
      subscription: subscription("past_due", false),
      expected: [
        { term: "Pagamento pendente desde", value: "09/11/2026" },
        { term: "Regularize até", value: "19/11/2026" },
      ],
    },
    {
      caso: "suspensa",
      subscription: subscription("suspended", false),
      expected: [
        { term: "Acesso pago até", value: "09/11/2026" },
        { term: "Somente leitura até", value: "09/12/2026" },
      ],
    },
    {
      caso: "cancelada",
      subscription: subscription("canceled", true),
      expected: [
        { term: "Acesso pago até", value: "09/11/2026" },
        { term: "Somente leitura até", value: "09/12/2026" },
      ],
    },
    {
      caso: "bloqueada",
      subscription: subscription("blocked", true),
      expected: [{ term: "Acesso pago até", value: "09/11/2026" }],
    },
    {
      caso: "sem fim de período (cortesia ou legado)",
      subscription: subscription("active", false, null),
      expected: [],
    },
  ])("rotula as datas da assinatura $caso no fuso da clínica", ({ subscription: current, expected }) => {
    expect(periodDetails(current, access(current.status ?? "active"), CLINIC_TIMEZONE)).toEqual(expected);
  });
});
