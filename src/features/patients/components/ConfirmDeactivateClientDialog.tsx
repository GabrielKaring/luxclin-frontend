"use client";

import { useState } from "react";
import { Input, Label, LuxConfirmDialog } from "@/shared/ui";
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
    } catch {}
  }

  return (
    <LuxConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Inativar paciente"
      description={
        <>
          Esta ação inativa <strong>{client.full_name}</strong>. O paciente não poderá ser
          selecionado para novos agendamentos. Para confirmar, digite o nome completo do paciente.
        </>
      }
      confirmLabel="Inativar paciente"
      pendingLabel="Inativando..."
      cancelLabel="Cancelar"
      destructive
      pending={deactivate.isPending}
      confirmDisabled={!matches}
      onConfirm={handleConfirm}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm-name">Nome do paciente</Label>
        <Input
          id="confirm-name"
          value={confirmName}
          onChange={(e) => setConfirmName(e.target.value)}
          placeholder={client.full_name}
          autoComplete="off"
        />
      </div>
    </LuxConfirmDialog>
  );
}
