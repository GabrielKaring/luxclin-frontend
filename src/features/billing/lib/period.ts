import type { BillingSubscription, ClinicAccess } from "@/shared/types/billing";
import { billingDate } from "./format";

export interface PeriodDetail {
  term: string;
  value: string;
}

function detailWhen(term: string, value: string | null): PeriodDetail[] {
  return value ? [{ term, value }] : [];
}

export function periodDetails(
  subscription: BillingSubscription,
  access: ClinicAccess | null,
  timeZone?: string,
): PeriodDetail[] {
  const periodEnd = billingDate(subscription.currentPeriodEnd, timeZone);

  if (!periodEnd) return [];

  const graceEndsAt = billingDate(access?.graceEndsAt ?? null, timeZone);
  const blockedAt = billingDate(access?.blockedAt ?? null, timeZone);

  switch (subscription.status) {
    case "active":
      return [
        {
          term: subscription.cancelAtPeriodEnd ? "Acesso até" : "Próxima cobrança",
          value: periodEnd,
        },
      ];
    case "past_due":
      return [
        { term: "Pagamento pendente desde", value: periodEnd },
        ...detailWhen("Regularize até", graceEndsAt),
      ];
    case "suspended":
    case "canceled":
      return [
        { term: "Acesso pago até", value: periodEnd },
        ...detailWhen("Somente leitura até", blockedAt),
      ];
    case "blocked":
      return [{ term: "Acesso pago até", value: periodEnd }];
    default:
      return [];
  }
}
