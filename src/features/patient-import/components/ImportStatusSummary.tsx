"use client";

import { FileUp } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button } from "@/shared/ui";
import { IMPORT_STATUS_LABELS, isImportRunning, type ClientImport } from "../lib/clientImport";

interface ImportStatusSummaryProps {
  clientImport: ClientImport;
  onSendAnother: () => void;
}

export function ImportStatusSummary({
  clientImport,
  onSendAnother,
}: Readonly<ImportStatusSummaryProps>) {
  const hydrated = useHydrated();

  return (
    <div className="space-y-4">
      <p role="status" className="text-body-sm text-neutral-800">
        <span className="font-semibold">Situação: </span>
        {IMPORT_STATUS_LABELS[clientImport.status]}
      </p>

      {!isImportRunning(clientImport.status) && (
        <Button type="button" variant="outline" disabled={!hydrated} onClick={onSendAnother}>
          <FileUp className="size-4" />
          Enviar outro arquivo
        </Button>
      )}
    </div>
  );
}
