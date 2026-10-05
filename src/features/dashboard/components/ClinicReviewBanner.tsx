"use client";

import { useRouter } from "next/navigation";
import { useAppointmentsInReview } from "@/shared/hooks/useAppointmentsInReview";
import { useCan } from "@/shared/providers/permissions-provider";
import { LuxConflictBanner } from "@/shared/ui";
import { reviewMessage, reviewTitle } from "../lib/review";

export function ClinicReviewBanner() {
  const router = useRouter();
  const resolvesReview = useCan("appointments.edit");
  const { data } = useAppointmentsInReview(undefined, { enabled: resolvesReview });
  const firstDate = data?.firstDate;

  if (!data || !firstDate) return null;

  return (
    <LuxConflictBanner
      title={reviewTitle(data.count)}
      message={reviewMessage(data.count, firstDate)}
      resolveLabel="Ir para a agenda"
      onResolve={() => router.push(`/appointments?date=${firstDate}`)}
    />
  );
}
