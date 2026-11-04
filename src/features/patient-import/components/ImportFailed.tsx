"use client";

import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, FormAlert } from "@/shared/ui";
import { useConfirmClientImport } from "../hooks/useConfirmClientImport";
import { isClinicAccessDenial } from "../hooks/useStartClientImport";
import type { ClientImport } from "../lib/clientImport";
import { ImportResultCounts } from "./ImportResultCounts";

const rowCount = new Intl.NumberFormat("pt-BR");

interface ImportFailedProps {
  clientImport: ClientImport;
  writable: boolean;
}

function importedSoFar(imported: number): string {
  if (imported === 0) return "Nenhum paciente entrou ainda.";
  if (imported === 1) return "1 paciente já entrou.";

  return `${rowCount.format(imported)} pacientes já entraram.`;
}

export function ImportFailed({ clientImport, writable }: Readonly<ImportFailedProps>) {
  const hydrated = useHydrated();
  const resume = useConfirmClientImport();
  const result = clientImport.result;
  const serverError =
    resume.error && !isClinicAccessDenial(resume.error) ? resume.error.message : null;

  return (
    <div className="space-y-4">
      <p
        role="status"
        className="flex items-start gap-2 rounded-lg bg-warning-bg p-3 text-body-sm text-warning-fg"
      >
        <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          A importação parou antes de terminar. {importedSoFar(result?.imported ?? 0)} Retome para
          continuar de onde parou, sem repetir quem já entrou.
        </span>
      </p>

      {result && <ImportResultCounts result={result} />}

      {serverError && <FormAlert>{serverError}</FormAlert>}

      <Button
        type="button"
        disabled={!hydrated || !writable || resume.isPending}
        aria-busy={resume.isPending}
        onClick={() => {
          resume.reset();
          resume.mutate(clientImport.id);
        }}
      >
        {resume.isPending ? (
          <Loader2 className="size-4 motion-safe:animate-spin" />
        ) : (
          <RotateCcw className="size-4" />
        )}
        {resume.isPending ? "Retomando..." : "Retomar importação"}
      </Button>
    </div>
  );
}
