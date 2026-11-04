"use client";

import { CheckCircle2, Download, Loader2 } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, FormAlert } from "@/shared/ui";
import { useClientImportReport } from "../hooks/useClientImportReport";
import type { ClientImport } from "../lib/clientImport";
import { ImportResultCounts } from "./ImportResultCounts";

interface ImportCompletedProps {
  clientImport: ClientImport;
}

export function ImportCompleted({ clientImport }: Readonly<ImportCompletedProps>) {
  const hydrated = useHydrated();
  const report = useClientImportReport();
  const result = clientImport.result;
  const hasRejected = (result?.rejected ?? 0) > 0;

  return (
    <div className="space-y-4">
      <p
        role="status"
        className="flex items-start gap-2 rounded-lg bg-success-bg p-3 text-body-sm text-success-fg"
      >
        <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0" />
        {(result?.imported ?? 0) > 0
          ? "Importação concluída. Os pacientes importados já estão na lista de pacientes."
          : "Importação concluída, mas nenhum paciente novo entrou na lista de pacientes."}
      </p>

      {result && <ImportResultCounts result={result} />}

      {hasRejected && (
        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            disabled={!hydrated || report.isPending}
            aria-busy={report.isPending}
            onClick={() => report.mutate(clientImport.id)}
          >
            {report.isPending ? (
              <Loader2 className="size-4 motion-safe:animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            Baixar linhas recusadas
          </Button>
          {report.error && <FormAlert>{report.error.message}</FormAlert>}
        </div>
      )}
    </div>
  );
}
