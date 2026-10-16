import { Info } from "lucide-react";
import { formatDate } from "@/shared/lib/utils";
import type { NextProcedureRules } from "@/shared/types/analytics";
import { isInsufficientSample } from "../lib/nextProcedure";
import { NextProcedureRuleList } from "./NextProcedureRuleList";
import { InsufficientSampleNotice, InsufficientSampleState } from "./NextProcedureStates";

interface NextProcedureResultProps {
  result: NextProcedureRules;
}

export function NextProcedureResult({ result }: Readonly<NextProcedureResultProps>) {
  const hasRules = result.rules.length > 0;

  return (
    <div className="space-y-3">
      <header className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h4 className="min-w-0 text-body font-semibold">Depois de {result.procedure_name}</h4>
          <p className="text-caption">
            Calculado em{" "}
            <time dateTime={result.feature_date}>{formatDate(result.feature_date)}</time>
          </p>
        </div>
        {result.age_band === null && <ClinicWideNotice />}
        {hasRules && isInsufficientSample(result) && <InsufficientSampleNotice />}
      </header>

      {hasRules ? <NextProcedureRuleList rules={result.rules} /> : <InsufficientSampleState />}
    </div>
  );
}

function ClinicWideNotice() {
  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-md border border-info-border bg-info-bg p-3 text-info-fg"
    >
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
      <p className="text-body-sm">
        A faixa não tem sequência suficiente: resultado do conjunto geral da clínica
      </p>
    </div>
  );
}
