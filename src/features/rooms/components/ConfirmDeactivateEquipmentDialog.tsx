"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@/shared/ui";
import type { Equipment } from "@/shared/types/equipment";
import { useDeactivateEquipment } from "../hooks/useEquipment";

interface Props {
  equipment: Equipment;
  onClose: () => void;
}

export function ConfirmDeactivateEquipmentDialog({ equipment, onClose }: Readonly<Props>) {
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
        <Dialog.Overlay data-slot="overlay" className="fixed inset-0 bg-black/50 z-40" />
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
          <Dialog.Content data-slot="dialog-content" className="pointer-events-auto w-full max-w-sm rounded-lg bg-white p-6 shadow-xl">
          <Dialog.Title className="text-h2 mb-2">Inativar equipamento</Dialog.Title>
          <Dialog.Description className="text-sm text-neutral-600 mb-4">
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
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
