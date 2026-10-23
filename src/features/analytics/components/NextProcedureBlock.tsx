"use client";

import { useId, useState } from "react";
import { useActiveProcedures } from "@/shared/hooks/useActiveProcedures";
import { useNextProcedureRules } from "../hooks/useNextProcedureRules";
import { NextProcedureResult } from "./NextProcedureResult";
import {
  NextProcedureFailure,
  NextProcedurePrompt,
  NoActiveProcedures,
} from "./NextProcedureStates";
import { ProcedureSelect, ProcedureSelectSkeleton } from "./ProcedureSelect";
import { RecommendationFailure, RecommendationSkeleton } from "./RecommendationStates";

export function NextProcedureBlock({ ageBand }: Readonly<{ ageBand: string }>) {
  const headingId = useId();
  const [procedureId, setProcedureId] = useState<string | null>(null);

  return (
    <section aria-labelledby={headingId} className="space-y-4 border-t border-neutral-100 pt-5">
      <div className="space-y-1">
        <h3 id={headingId} className="text-h3">
          Próximos procedimentos
        </h3>
        <p className="text-body-sm text-neutral-600">
          O que os pacientes de {ageBand} anos costumam fazer depois de um procedimento.
        </p>
      </div>

      <ProcedurePicker value={procedureId} onValueChange={setProcedureId} />

      {procedureId && <NextProcedureRules procedureId={procedureId} ageBand={ageBand} />}
    </section>
  );
}

interface ProcedurePickerProps {
  value: string | null;
  onValueChange: (procedureId: string) => void;
}

function ProcedurePicker({ value, onValueChange }: Readonly<ProcedurePickerProps>) {
  const procedures = useActiveProcedures();

  if (procedures.isError) {
    return (
      <RecommendationFailure
        error={procedures.error}
        isFetching={procedures.isFetching}
        onRetry={procedures.refetch}
      />
    );
  }

  if (!procedures.data) return <ProcedureSelectSkeleton />;

  if (procedures.data.length === 0) return <NoActiveProcedures />;

  return (
    <>
      <ProcedureSelect procedures={procedures.data} value={value} onValueChange={onValueChange} />
      {!value && <NextProcedurePrompt />}
    </>
  );
}

interface NextProcedureRulesProps {
  procedureId: string;
  ageBand: string;
}

function NextProcedureRules({ procedureId, ageBand }: Readonly<NextProcedureRulesProps>) {
  const rules = useNextProcedureRules(procedureId, ageBand);

  if (rules.data) return <NextProcedureResult result={rules.data} />;

  if (rules.isError) {
    return (
      <NextProcedureFailure
        error={rules.error}
        isFetching={rules.isFetching}
        onRetry={rules.refetch}
      />
    );
  }

  return <RecommendationSkeleton label="Carregando os próximos procedimentos" />;
}
