import { ACCESS_STATUS_LABELS } from "@/shared/lib/billing/labels";
import type { ClinicAccessStatus } from "@/shared/types/billing";
import { LuxBadge, type LuxBadgeVariant } from "@/shared/ui";

const STATUS_TONES: Record<ClinicAccessStatus, LuxBadgeVariant> = {
  trial: "info",
  trial_expired: "warning",
  active: "success",
  past_due: "warning",
  suspended: "danger",
  canceled: "neutral",
  blocked: "danger",
};

interface SubscriptionStatusBadgeProps {
  status: ClinicAccessStatus;
}

export function SubscriptionStatusBadge({ status }: Readonly<SubscriptionStatusBadgeProps>) {
  return (
    <LuxBadge variant={STATUS_TONES[status]} dot>
      {ACCESS_STATUS_LABELS[status]}
    </LuxBadge>
  );
}
