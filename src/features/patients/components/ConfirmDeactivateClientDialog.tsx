"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button, Input, Label } from "@/shared/ui";
import type { Client } from "@/shared/types/client";
import { useDeactivateClient } from "../hooks/useClients";

interface Props {
  client: Client;
  onClose: () => void;
}

export function ConfirmDeactivateClientDialog({ client, onClose }: Readonly<Props>) {
  const [confirmName, setConfirmName] = useState("");
  const deactivate = useDeactivateClient();
  const matches = confirmName.trim() === client.full_name.trim();

  async function handleConfirm() {
    if (!matches) return;
    try {
      await deactivate.mutateAsync(client.id);
      onClose();
    } catch {
      // Erro já tratado via toast no onError da mutation.
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold mb-2">Inativar paciente</Dialog.Title>
          <Dialog.Description className="text-sm text-neutral-600 mb-4">
            Esta ação inativa <strong>{client.full_name}</strong>. O paciente não poderá ser
            selecionado para novos agendamentos. Para confirmar, digite o nome completo do paciente.
          </Dialog.Description>

          <div className="flex flex-col gap-1.5 mb-5">
            <Label htmlFor="confirm-name">Nome do paciente</Label>
            <Input
              id="confirm-name"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={client.full_name}
              autoComplete="off"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={deactivate.isPending}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              disabled={!matches || deactivate.isPending}
            >
              {deactivate.isPending ? "Inativando..." : "Inativar paciente"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
