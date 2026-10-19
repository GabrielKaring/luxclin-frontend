import type { NextProcedureRule } from "@/shared/types/analytics";
import { formatConfidence, formatDayWindow, formatLift } from "../lib/nextProcedure";

interface NextProcedureRuleListProps {
  rules: readonly NextProcedureRule[];
}

export function NextProcedureRuleList({ rules }: Readonly<NextProcedureRuleListProps>) {
  return (
    <ol aria-label="Procedimentos seguintes" className="flex flex-col divide-y divide-neutral-100">
      {rules.map((rule) => (
        <li key={rule.procedure_id} className="space-y-1 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <h5 className="min-w-0 text-body font-semibold">{rule.procedure_name}</h5>
            <span className="lux-num shrink-0 text-body font-semibold text-neutral-800">
              {formatConfidence(rule.confidence)}
            </span>
          </div>
          <p className="flex flex-wrap gap-x-3 text-body-sm text-neutral-700">
            <span className="lux-num">
              {formatDayWindow(rule.days_p25, rule.days_median, rule.days_p75)}
            </span>
            {rule.lift !== null && <span className="lux-num">{formatLift(rule.lift)}</span>}
          </p>
          <p className="text-body-sm text-neutral-600">{rule.evidence.summary}</p>
        </li>
      ))}
    </ol>
  );
}
