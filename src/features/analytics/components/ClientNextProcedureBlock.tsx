"use client";

import { useId } from "react";
import { useClientNextProcedure } from "../hooks/useClientNextProcedure";
import { ClientNextProcedureResult } from "./ClientNextProcedureResult";
import { NoClientNextProcedureData } from "./ClientNextProcedureStates";
import { NextProcedureFailure } from "./NextProcedureStates";
import { RecommendationSkeleton } from "./RecommendationStates";

export function ClientNextProcedureBlock({ clientId }: Readonly<{ clientId: string }>) {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="space-y-4 border-t border-neutral-100 pt-5">
      <div className="space-y-1">
        <h3 id={headingId} className="text-h3">
          Próximos procedimentos
        </h3>
        <p className="text-body-sm text-neutral-600">
          O que os pacientes com o perfil dele costumam fazer depois do último procedimento.
        </p>
      </div>

      <ClientNextProcedureContent clientId={clientId} />
    </section>
  );
}

function ClientNextProcedureContent({ clientId }: Readonly<{ clientId: string }>) {
  const nextProcedure = useClientNextProcedure(clientId);

  if (nextProcedure.data) return <ClientNextProcedureResult result={nextProcedure.data} />;

  if (nextProcedure.isError) {
    return (
      <NextProcedureFailure
        error={nextProcedure.error}
        isFetching={nextProcedure.isFetching}
        onRetry={nextProcedure.refetch}
        notFound={<NoClientNextProcedureData />}
      />
    );
  }

  return <RecommendationSkeleton label="Carregando os próximos procedimentos" />;
}
