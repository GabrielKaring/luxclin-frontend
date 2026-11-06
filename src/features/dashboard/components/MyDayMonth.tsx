"use client";

import { failureMessage, isAccessDenied, isUserRetryable } from "@/shared/lib/http-error";
import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency } from "@/shared/lib/utils";
import type { ProfessionalMonth } from "@/shared/types/dashboard";
import { LuxRefreshFailed, LuxRetryButton, LuxStatCard, LuxStatCardSkeleton } from "@/shared/ui";
import { useProfessionalDashboard } from "../hooks/useProfessionalDashboard";

function monthSub({ period, commission_amount }: ProfessionalMonth): string {
  const month = formatPeriod(period);

  if (commission_amount === null) return month;

  return `${month} · Comissão do mês até agora: ${formatCurrency(commission_amount)}`;
}

export function MyDayMonth() {
  const { data, isPending, isFetching, error, refetch } = useProfessionalDashboard();

  if (isPending) return <LuxStatCardSkeleton />;

  if (!data) {
    if (isAccessDenied(error)) return null;

    return (
      <LuxRefreshFailed
        failed
        message="Não foi possível carregar os seus números de hoje e do mês."
        detail={failureMessage(error)}
        action={
          isUserRetryable(error) ? (
            <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
          ) : undefined
        }
      />
    );
  }

  return (
    <LuxStatCard
      label="Procedimentos no mês"
      value={data.month.procedures_completed}
      sub={monthSub(data.month)}
    />
  );
}
