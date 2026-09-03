"use client";

import { Button, Label, Textarea } from "@/shared/ui";

interface AppointmentCancelFormProps {
  reason: string;
  onReasonChange: (reason: string) => void;
  pending: boolean;
  onBack: () => void;
  onConfirm: () => void;
}

export function AppointmentCancelForm({
  reason,
  onReasonChange,
  pending,
  onBack,
  onConfirm,
}: Readonly<AppointmentCancelFormProps>) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-danger-border bg-danger-bg p-3">
      <Label htmlFor="reason">Motivo do cancelamento *</Label>
      <Textarea
        id="reason"
        rows={2}
        value={reason}
        onChange={(e) => onReasonChange(e.target.value)}
        placeholder="Descreva o motivo..."
      />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}>Voltar</Button>
        <Button
          size="sm"
          className="bg-danger-fg hover:bg-danger-fg/90"
          disabled={reason.trim().length === 0 || pending}
          onClick={onConfirm}
        >
          Confirmar cancelamento
        </Button>
      </div>
    </div>
  );
}
