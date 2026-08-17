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
  filtered?: boolean;
}

export function ClosePeriodAction({
  period,
  totals,
  filtered = false,
}: Readonly<ClosePeriodActionProps>) {
  const [confirming, setConfirming] = useState(false);
  const close = useCloseCommissionsPeriod();

  if (!totals) return null;

  const scope = filtered ? " Vale para toda a clínica, não só para o profissional selecionado." : "";

  if (totals.period_status === "paid") {
    return (
      <p className="text-sm text-muted-foreground">
        Período fechado — comissões pagas não podem ser alteradas.{scope}
      </p>
    );
  }

  if (totals.commissions_count === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Não há comissão em aberto em {formatPeriod(period)} — nada a fechar.{scope}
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
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => setConfirming(true)}>Fechar período</Button>
        {filtered && (
          <span className="text-body-sm text-neutral-600">
            O fechamento vale para toda a clínica, não só para o profissional selecionado.
          </span>
        )}
      </div>

      <LuxConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Fechar período"
        description={
          <>
            <p>
              {formatPeriod(period)} — total do período na clínica:{" "}
              {formatCurrency(totals.total_amount)}. Serão fechadas as comissões ainda em aberto de
              todos os profissionais, mesmo com um filtro aplicado na tela.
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
