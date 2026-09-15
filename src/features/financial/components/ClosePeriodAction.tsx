"use client";

import { useState } from "react";
import { formatPeriod } from "@/shared/lib/period";
import { formatCurrency } from "@/shared/lib/utils";
import type { CommissionTotals } from "@/shared/types/financial";
import { Button, LuxConfirmDialog } from "@/shared/ui";
import { useCloseCommissionsPeriod } from "../hooks/useCloseCommissionsPeriod";

const CLINIC_SCOPE =
  "O fechamento vale para toda a clínica, não só para o profissional selecionado.";

interface ClosePeriodNoteProps {
  period: string;
  totals?: CommissionTotals;
  filtered?: boolean;
}

interface ClosePeriodActionProps {
  period: string;
  totals?: CommissionTotals;
}

export function ClosePeriodNote({
  period,
  totals,
  filtered = false,
}: Readonly<ClosePeriodNoteProps>) {
  if (!totals) return null;

  const scope = filtered ? ` ${CLINIC_SCOPE}` : "";

  if (totals.period_status === "paid") {
    return (
      <p className="text-body-sm text-neutral-600">
        Período fechado — comissões pagas não podem ser alteradas.{scope}
      </p>
    );
  }

  if (totals.commissions_count === 0) {
    return (
      <p className="text-body-sm text-neutral-600">
        Não há comissão em aberto em {formatPeriod(period)} — nada a fechar.{scope}
      </p>
    );
  }

  if (!filtered) return null;

  return <p className="text-body-sm text-neutral-600">{CLINIC_SCOPE}</p>;
}

function isClosable(totals: CommissionTotals): boolean {
  return totals.period_status !== "paid" && totals.commissions_count > 0;
}

export function ClosePeriodAction({ period, totals }: Readonly<ClosePeriodActionProps>) {
  const [confirming, setConfirming] = useState(false);
  const close = useCloseCommissionsPeriod();

  if (!totals || !isClosable(totals)) return null;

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
