"use client";

import { useAppointmentsInReview } from "@/shared/hooks/useAppointmentsInReview";
import { failureMessage, isAccessDenied, isUserRetryable } from "@/shared/lib/http-error";
import { LuxConflictBanner, LuxRefreshFailed, LuxRetryButton } from "@/shared/ui";
import { describeInReview } from "../lib/labels";

interface AgendaReviewBannerProps {
  professionalId: string;
  enabled: boolean;
  onGoToDate: (date: string) => void;
}

export function AgendaReviewBanner({
  professionalId,
  enabled,
  onGoToDate,
}: Readonly<AgendaReviewBannerProps>) {
  const { data, isError, isFetching, error, refetch } = useAppointmentsInReview(professionalId, {
    enabled,
  });

  if (!enabled || isAccessDenied(error)) return null;

  if (!data) {
    return (
      <LuxRefreshFailed
        failed={isError}
        message="Não foi possível verificar os agendamentos em revisão."
        detail={failureMessage(error)}
        action={
          isUserRetryable(error) ? (
            <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
          ) : undefined
        }
      />
    );
  }

  const { count, firstDate } = data;

  if (!firstDate) return null;

  return (
    <LuxConflictBanner
      title="Agendamentos precisam de revisão"
      message={describeInReview(count, firstDate)}
      resolveLabel="Ir para a data"
      onResolve={() => onGoToDate(firstDate)}
    />
  );
}
