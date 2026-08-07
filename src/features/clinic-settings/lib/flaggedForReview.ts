import { WEEKDAYS } from "../schemas";
import type { FlaggedForReviewDay } from "../types";

export function describeFlaggedDays(days: FlaggedForReviewDay[]): string {
  return days
    .map((day) => {
      const label = WEEKDAYS.find((weekday) => weekday.value === day.weekday)?.label;

      return `${label ?? `dia ${day.weekday}`}: ${day.count}`;
    })
    .join(" · ");
}
