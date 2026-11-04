"use client";

import { Clock, FileUp } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, FormAlert } from "@/shared/ui";
import { IMPORT_STATUS_LABELS, isImportRunning, type ClientImport } from "../lib/clientImport";
import { ImportCompleted } from "./ImportCompleted";
import { ImportFailed } from "./ImportFailed";
import { ImportMappingPanel } from "./ImportMappingPanel";
import { ImportPreview } from "./ImportPreview";
import { ImportProgressBar } from "./ImportProgressBar";

interface ImportStatusSummaryProps {
  clientImport: ClientImport;
  writable: boolean;
  onSendAnother: () => void;
}

interface ImportStatusDetailProps {
  clientImport: ClientImport;
  writable: boolean;
}

function ImportStatusDetail({ clientImport, writable }: Readonly<ImportStatusDetailProps>) {
  switch (clientImport.status) {
    case "analyzing":
    case "importing":
      return <ImportProgressBar stage={clientImport.status} progress={clientImport.progress} />;
    case "analysis_failed":
      return (
        <div className="space-y-4">
          <FormAlert>
            A análise do arquivo falhou. Confira a associação das colunas e reanalise, ou envie
            outro arquivo.
          </FormAlert>
          <ImportMappingPanel
            key={clientImport.id}
            clientImport={clientImport}
            writable={writable}
          />
        </div>
      );
    case "expired":
      return (
        <p
          role="status"
          className="flex items-start gap-2 rounded-lg bg-warning-bg p-3 text-body-sm text-warning-fg"
        >
          <Clock aria-hidden className="mt-0.5 size-4 shrink-0" />
          Esta importação venceu. Envie o arquivo de novo para importar.
        </p>
      );
    case "analyzed":
      return (
        <ImportPreview key={clientImport.id} clientImport={clientImport} writable={writable} />
      );
    case "completed":
      return <ImportCompleted key={clientImport.id} clientImport={clientImport} />;
    case "import_failed":
      return <ImportFailed key={clientImport.id} clientImport={clientImport} writable={writable} />;
    default:
      return (
        <p role="status" className="text-body-sm text-neutral-800">
          <span className="font-semibold">Situação: </span>
          {IMPORT_STATUS_LABELS[clientImport.status]}
        </p>
      );
  }
}

export function ImportStatusSummary({
  clientImport,
  writable,
  onSendAnother,
}: Readonly<ImportStatusSummaryProps>) {
  const hydrated = useHydrated();

  return (
    <div className="space-y-4">
      <ImportStatusDetail clientImport={clientImport} writable={writable} />

      {!isImportRunning(clientImport.status) && (
        <Button type="button" variant="outline" disabled={!hydrated} onClick={onSendAnother}>
          <FileUp className="size-4" />
          Enviar outro arquivo
        </Button>
      )}
    </div>
  );
}
