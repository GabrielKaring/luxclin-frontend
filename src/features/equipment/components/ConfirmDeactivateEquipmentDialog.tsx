"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/shared/ui";
import type { Equipment } from "@/shared/types/equipment";
import { useDeactivateEquipment } from "../hooks/useEquipment";

interface Props {
  equipment: Equipment;
  onClose: () => void;
}

export function ConfirmDeactivateEquipmentDialog({ equipment, onClose }: Props) {
  const deactivate = useDeactivateEquipment();

  async function handleConfirm() {
    try {
      await deactivate.mutateAsync(equipment.id);
      onClose();
    } catch {
      // Error already handled by mutation onError/toast; prevents unhandled rejection.
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg bg-background p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold mb-2">Inativar Equipamento</Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground mb-4">
            Tem certeza que deseja inativar o equipamento <strong>{equipment.name}</strong>? Esta
            ação é irreversível pela interface.
          </Dialog.Description>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={deactivate.isPending}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleConfirm} disabled={deactivate.isPending}>
              {deactivate.isPending ? "Inativando..." : "Inativar"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
