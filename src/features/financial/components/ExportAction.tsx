"use client";

import { Download } from "lucide-react";
import { Button } from "@/shared/ui";
import { useFinancialExport } from "../hooks/useFinancialExport";

interface ExportActionProps {
  period: string;
  professionalId: string;
}

export function ExportAction({ period, professionalId }: Readonly<ExportActionProps>) {
  const exportReport = useFinancialExport();

  return (
    <Button
      variant="outline"
      onClick={() => exportReport.mutate({ period, professionalId })}
      disabled={exportReport.isPending}
    >
      <Download className="size-4" />
      {exportReport.isPending ? "Exportando..." : "Exportar CSV"}
    </Button>
  );
}
