import { WEEKDAYS } from "./weekdays";
import type { FlaggedForReviewDay } from "@/shared/types/clinic";

export function describeFlaggedDays(days: FlaggedForReviewDay[]): string {
  return days
    .map((day) => {
      const known = WEEKDAYS.find((weekday) => weekday.value === day.weekday)?.label;
      const label = known ?? `dia ${day.weekday}`;

      return `${label}: ${day.count}`;
    })
    .join(" · ");
}
