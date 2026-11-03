"use client";

import { useRouter } from "next/navigation";
import { useAppointmentsInReview } from "@/shared/hooks/useAppointmentsInReview";
import { failureMessage, isAccessDenied, isUserRetryable } from "@/shared/lib/http-error";
import { useCan } from "@/shared/providers/permissions-provider";
import { LuxConflictBanner, LuxRefreshFailed, LuxRetryButton } from "@/shared/ui";
import { reviewMessage, reviewTitle } from "../lib/review";

export function ClinicReviewBanner() {
  const router = useRouter();
  const seesAgenda = useCan("appointments.view-all");
  const resolvesReview = useCan("appointments.edit") && seesAgenda;
  const { data, isError, isFetching, error, refetch } = useAppointmentsInReview(undefined, {
    enabled: resolvesReview,
  });

  if (!resolvesReview || isAccessDenied(error)) return null;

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

  const { firstDate } = data;

  if (!firstDate) return null;

  return (
    <LuxConflictBanner
      title={reviewTitle(data.count)}
      message={reviewMessage(data.count, firstDate)}
      resolveLabel="Ir para a agenda"
      onResolve={() => router.push(`/appointments?date=${firstDate}`)}
    />
  );
}
