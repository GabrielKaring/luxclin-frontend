"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui";

interface ConfirmFinalizeDialogProps {
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmFinalizeDialog({
  pending,
  onConfirm,
  onClose,
}: Readonly<ConfirmFinalizeDialogProps>) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Finalizar prontuário</DialogTitle>
          <DialogDescription>
            O prontuário ficará somente leitura e o atendimento será concluído. Depois disso, a
            evolução clínica só pode ser complementada por adendo.
          </DialogDescription>
        </DialogHeader>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={onConfirm} disabled={pending}>
            {pending ? "Finalizando..." : "Finalizar prontuário"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
