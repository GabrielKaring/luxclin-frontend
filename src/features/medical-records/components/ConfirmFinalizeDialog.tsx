"use client";

import { LuxConfirmDialog } from "@/shared/ui";

interface ConfirmFinalizeDialogProps {
  open: boolean;
  pending: boolean;
  commissionFor?: string;
  error?: string | null;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}

export function ConfirmFinalizeDialog({
  open,
  pending,
  commissionFor,
  error,
  onConfirm,
  onOpenChange,
}: Readonly<ConfirmFinalizeDialogProps>) {
  return (
    <LuxConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Finalizar atendimento"
      description={
        <div className="flex flex-col gap-2">
          <p>O registro fica somente leitura. Complementos entram por adendo.</p>
          <p>O atendimento é concluído.</p>
          {commissionFor !== undefined && <p>A comissão é lançada para {commissionFor}.</p>}
        </div>
      }
      confirmLabel="Finalizar atendimento"
      pendingLabel="Finalizando…"
      pending={pending}
      onConfirm={onConfirm}
    >
      {error && (
        <p role="alert" className="text-body-sm text-danger-fg">
          {error}
        </p>
      )}
    </LuxConfirmDialog>
  );
}
