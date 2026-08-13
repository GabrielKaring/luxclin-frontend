"use client";

import { useState } from "react";
import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency } from "@/shared/lib/utils";
import type { CommissionTotals } from "@/shared/types/financial";
import { Button, LuxConfirmDialog } from "@/shared/ui";
import { useCloseCommissionsPeriod } from "../hooks/useCloseCommissionsPeriod";

interface ClosePeriodActionProps {
  period: string;
  totals?: CommissionTotals;
}

export function ClosePeriodAction({ period, totals }: Readonly<ClosePeriodActionProps>) {
  const [confirming, setConfirming] = useState(false);
  const close = useCloseCommissionsPeriod();

  if (!totals) return null;

  if (totals.period_status === "paid") {
    return (
      <p className="text-sm text-muted-foreground">
        Período fechado — comissões pagas não podem ser alteradas.
      </p>
    );
  }

  if (totals.commissions_count === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Não há comissão em aberto em {formatPeriod(period)} — nada a fechar.
      </p>
    );
  }

  async function handleClose() {
    try {
      await close.mutateAsync(period);
      setConfirming(false);
    } catch {
      // A mensagem de erro já é exibida pelo hook.
    }
  }

  return (
    <>
      <Button onClick={() => setConfirming(true)}>Fechar período</Button>

      <LuxConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Fechar período"
        description={
          <>
            <p>
              {formatPeriod(period)} — total do período: {formatCurrency(totals.total_amount)}.
              Serão fechadas apenas as comissões ainda em aberto.
            </p>
            <p className="mt-2">
              O fechamento não pode ser desfeito: as comissões passam a pagas e o valor fica
              imutável.
            </p>
          </>
        }
        confirmLabel="Fechar período"
        pendingLabel="Fechando..."
        destructive
        pending={close.isPending}
        onConfirm={handleClose}
      />
    </>
  );
}
