import { IMPORT_STATUS_LABELS, type ClientImport } from "../lib/clientImport";
import { assignmentKey } from "../lib/importMapping";
import { ImportMappingPanel } from "./ImportMappingPanel";
import { ImportRowsBrowser } from "./ImportRowsBrowser";
import { ImportTotals } from "./ImportTotals";

interface ImportPreviewProps {
  clientImport: ClientImport;
  writable: boolean;
}

export function ImportPreview({ clientImport, writable }: Readonly<ImportPreviewProps>) {
  return (
    <section aria-label="Prévia da importação" className="min-w-0 space-y-4">
      <div className="space-y-1">
        <p role="status" className="text-body-sm text-neutral-800">
          <span className="font-semibold">Situação: </span>
          {IMPORT_STATUS_LABELS.analyzed}
        </p>
        <p className="text-body-sm text-neutral-600">
          Confira as linhas antes de importar. As células destacadas mostram o que precisa de
          atenção.
        </p>
      </div>
      {clientImport.totals && <ImportTotals totals={clientImport.totals} />}
      <ImportMappingPanel
        key={assignmentKey(clientImport.id, clientImport.columns, clientImport.default_gender)}
        clientImport={clientImport}
        writable={writable}
      />
      <ImportRowsBrowser importId={clientImport.id} columns={clientImport.columns} />
    </section>
  );
}
