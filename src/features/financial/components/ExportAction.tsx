"use client";

import { Download, FileDown } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button } from "@/shared/ui";
import { useFinancialExport, type ExportFormat } from "../hooks/useFinancialExport";

interface ExportActionProps {
  period: string;
  professionalId: string;
  format?: ExportFormat;
}

const LABELS: Record<ExportFormat, string> = {
  csv: "Exportar CSV",
  pdf: "Exportar relatório em PDF",
};

export function ExportAction({
  period,
  professionalId,
  format = "csv",
}: Readonly<ExportActionProps>) {
  const exportReport = useFinancialExport();
  const hydrated = useHydrated();
  const Icon = format === "pdf" ? FileDown : Download;

  return (
    <Button
      variant="outline"
      onClick={() => exportReport.mutate({ period, professionalId, format })}
      disabled={!hydrated || exportReport.isPending}
    >
      <Icon className="size-4" />
      {exportReport.isPending ? "Exportando..." : LABELS[format]}
    </Button>
  );
}
