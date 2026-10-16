import { formatDate } from "@/shared/lib/utils";
import type { NextProcedureSuggestion, NextProcedureWindowStatus } from "@/shared/types/analytics";
import { LuxBadge, type LuxBadgeVariant } from "@/shared/ui";
import { WINDOW_STATUS_LABEL, formatConfidence, formatLift } from "../lib/nextProcedure";

const WINDOW_STATUS_VARIANT: Readonly<Record<NextProcedureWindowStatus, LuxBadgeVariant>> = {
  upcoming: "info",
  open: "success",
  overdue: "warning",
};

interface NextProcedureSuggestionListProps {
  suggestions: readonly NextProcedureSuggestion[];
}

export function NextProcedureSuggestionList({
  suggestions,
}: Readonly<NextProcedureSuggestionListProps>) {
  return (
    <ol aria-label="Procedimentos sugeridos" className="flex flex-col divide-y divide-neutral-100">
      {suggestions.map((suggestion) => (
        <li key={suggestion.procedure_id} className="space-y-1 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <h5 className="min-w-0 text-body font-semibold">{suggestion.procedure_name}</h5>
              <LuxBadge variant={WINDOW_STATUS_VARIANT[suggestion.window_status]}>
                {WINDOW_STATUS_LABEL[suggestion.window_status]}
              </LuxBadge>
            </div>
            <span className="lux-num shrink-0 text-body font-semibold text-neutral-800">
              {formatConfidence(suggestion.confidence)}
            </span>
          </div>
          <p className="flex flex-wrap gap-x-3 text-body-sm text-neutral-700">
            <ExpectedDates suggestion={suggestion} />
            {suggestion.lift !== null && (
              <span className="lux-num">{formatLift(suggestion.lift)}</span>
            )}
          </p>
          <p className="text-body-sm text-neutral-600">{suggestion.evidence.summary}</p>
        </li>
      ))}
    </ol>
  );
}

function ExpectedDates({ suggestion }: Readonly<{ suggestion: NextProcedureSuggestion }>) {
  return (
    <span className="lux-num">
      Esperado em <CalendarDay date={suggestion.expected_on} /> (entre{" "}
      <CalendarDay date={suggestion.expected_from} /> e{" "}
      <CalendarDay date={suggestion.expected_to} />)
    </span>
  );
}

function CalendarDay({ date }: Readonly<{ date: string }>) {
  return <time dateTime={date}>{formatDate(date)}</time>;
}
