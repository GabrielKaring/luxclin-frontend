import { formatDate } from "@/shared/lib/utils";
import type { ClientNextProcedure, LastProcedure } from "@/shared/types/analytics";
import { formatDaysSince } from "../lib/nextProcedure";
import {
  BelowMinimumAgeState,
  ClientInsufficientSampleState,
  MissingAgeState,
  NoProcedureHistoryState,
} from "./ClientNextProcedureStates";
import { NextProcedureSuggestionList } from "./NextProcedureSuggestionList";
import { InsufficientSampleNotice } from "./NextProcedureStates";
import { AgeNotice } from "./RecommendationNotices";

interface ClientNextProcedureResultProps {
  result: ClientNextProcedure;
}

export function ClientNextProcedureResult({ result }: Readonly<ClientNextProcedureResultProps>) {
  if (result.below_minimum_age) return <BelowMinimumAgeState />;

  if (result.last_procedure === null) return <NoProcedureHistoryState />;

  const hasSuggestions = result.suggestions.length > 0;

  return (
    <div className="space-y-3">
      <header className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <LastProcedureSummary lastProcedure={result.last_procedure} />
          <p className="text-caption">
            Calculado em{" "}
            <time dateTime={result.feature_date}>{formatDate(result.feature_date)}</time>
          </p>
        </div>
        {hasSuggestions && <AgeNotice missingAge={result.missing_age} belowMinimumAge={false} />}
        {hasSuggestions && result.low_confidence && <InsufficientSampleNotice />}
      </header>

      <ClientSuggestions result={result} />
    </div>
  );
}

function LastProcedureSummary({ lastProcedure }: Readonly<{ lastProcedure: LastProcedure }>) {
  return (
    <div className="min-w-0">
      <p className="text-body-sm text-neutral-600">Último procedimento</p>
      <h4 className="text-body font-semibold">
        {lastProcedure.procedure_name ?? "Procedimento sem nome registrado"}{" "}
        <span className="lux-num font-normal text-neutral-600">
          ({formatDaysSince(lastProcedure.days_since)})
        </span>
      </h4>
    </div>
  );
}

function ClientSuggestions({ result }: Readonly<ClientNextProcedureResultProps>) {
  if (result.suggestions.length > 0) {
    return <NextProcedureSuggestionList suggestions={result.suggestions} />;
  }

  if (result.missing_age) return <MissingAgeState />;

  return <ClientInsufficientSampleState />;
}
