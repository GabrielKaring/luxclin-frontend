import type { ClinicAccessStatus } from "@/shared/types/billing";

const READ_ONLY_STATUSES: ReadonlySet<ClinicAccessStatus> = new Set([
  "trial_expired",
  "suspended",
  "canceled",
  "blocked",
]);

export function allowsWrites(status: ClinicAccessStatus | null | undefined): boolean {
  return !status || !READ_ONLY_STATUSES.has(status);
}

export function allowsReads(status: ClinicAccessStatus | null | undefined): boolean {
  return status !== "blocked";
}
