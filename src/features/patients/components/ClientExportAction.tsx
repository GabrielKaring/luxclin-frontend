"use client";

import { Download, FileDown, Loader2 } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button } from "@/shared/ui";
import { useClientExport } from "../hooks/useClientExport";

export function ClientExportAction() {
  const hydrated = useHydrated();
  const { preparing, readyExport, downloading, requestExport, downloadExport } =
    useClientExport();

  return (
    <>
      {readyExport && !preparing && (
        <Button
          variant="outline"
          disabled={!hydrated || downloading}
          aria-busy={downloading}
          onClick={() => downloadExport(readyExport.id)}
        >
          <FileDown className="size-4" />
          Baixar exportação
        </Button>
      )}
      <Button
        variant="outline"
        disabled={!hydrated || preparing}
        aria-busy={preparing}
        onClick={requestExport}
      >
        {preparing ? (
          <Loader2 className="size-4 motion-safe:animate-spin" />
        ) : (
          <Download className="size-4" />
        )}
        {preparing ? "Preparando exportação..." : "Exportar pacientes"}
      </Button>
    </>
  );
}
