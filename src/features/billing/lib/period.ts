import type { BillingSubscription, ClinicAccess } from "@/shared/types/billing";
import { billingDate } from "./format";

export interface PeriodDetail {
  term: string;
  value: string;
}

export interface PeriodSituation extends ClinicAccess {
  cancelAtPeriodEnd?: boolean;
}

function detailWhen(term: string, iso: string | null, timeZone?: string): PeriodDetail[] {
  const value = billingDate(iso, timeZone);

  return value ? [{ term, value }] : [];
}

export function subscriptionSituation(
  subscription: BillingSubscription,
  access: ClinicAccess | null,
): PeriodSituation {
  return {
    status: subscription.status,
    trialEndsAt: access?.trialEndsAt ?? null,
    deletionAt: access?.deletionAt ?? null,
    currentPeriodEnd: subscription.currentPeriodEnd,
    graceEndsAt: access?.graceEndsAt ?? null,
    blockedAt: access?.blockedAt ?? null,
    cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
  };
}

export function periodDetails(situation: PeriodSituation, timeZone?: string): PeriodDetail[] {
  const { currentPeriodEnd, blockedAt } = situation;

  switch (situation.status) {
    case "trial":
      return detailWhen("Teste até", situation.trialEndsAt, timeZone);
    case "trial_expired":
      return detailWhen("Teste encerrado; dados eliminados em", situation.deletionAt, timeZone);
    case "active":
      return detailWhen(
        situation.cancelAtPeriodEnd ? "Cancelada, acesso até" : "Acesso pago até",
        currentPeriodEnd,
        timeZone,
      );
    case "past_due":
      return [
        ...detailWhen("Pagamento pendente desde", currentPeriodEnd, timeZone),
        ...detailWhen("Acesso total até", situation.graceEndsAt, timeZone),
      ];
    case "suspended":
      return [
        ...detailWhen("Pagamento pendente desde", currentPeriodEnd, timeZone),
        ...detailWhen("Bloqueio em", blockedAt, timeZone),
      ];
    case "canceled":
      return [
        ...detailWhen("Acesso pago até", currentPeriodEnd, timeZone),
        ...detailWhen("Bloqueio em", blockedAt, timeZone),
      ];
    case "blocked":
      return detailWhen("Bloqueada desde", blockedAt, timeZone);
    default:
      return [];
  }
}
