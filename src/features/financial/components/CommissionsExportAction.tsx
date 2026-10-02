"use client";

import { useId } from "react";
import { FileDown } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { formatPeriod } from "@/shared/lib/period";
import { Button } from "@/shared/ui";
import { useCommissions } from "../hooks/useCommissions";
import { useCommissionsExport } from "../hooks/useCommissionsExport";

interface CommissionsExportActionProps {
  period: string;
  professionalId: string;
}

export function CommissionsExportAction({
  period,
  professionalId,
}: Readonly<CommissionsExportActionProps>) {
  const noteId = useId();
  const hydrated = useHydrated();
  const exportStatement = useCommissionsExport();
  const summary = useCommissions(period, 1, professionalId);

  const loading = !summary.data && !summary.isError;
  const empty = summary.data?.totals.commissions_count === 0;

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="outline"
        onClick={() => exportStatement.mutate({ period, professionalId })}
        disabled={!hydrated || loading || empty || exportStatement.isPending}
        aria-describedby={empty ? noteId : undefined}
      >
        <FileDown className="size-4" />
        {exportStatement.isPending ? "Exportando..." : "Exportar extrato em PDF"}
      </Button>
      {empty && (
        <p id={noteId} className="text-body-sm text-neutral-600">
          Não há comissão em {formatPeriod(period)} para exportar.
        </p>
      )}
    </div>
  );
}
