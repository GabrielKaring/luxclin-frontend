"use client";

import { useState } from "react";
import { Input, Label, LuxConfirmDialog } from "@/shared/ui";
import type { Client } from "@/shared/types/client";
import { useDeleteClient } from "../hooks/useClients";

interface Props {
  client: Client;
  onClose: () => void;
}

export function ConfirmDeleteClientDialog({ client, onClose }: Readonly<Props>) {
  const [confirmName, setConfirmName] = useState("");
  const deleteClient = useDeleteClient();
  const matches = confirmName.trim() === client.full_name.trim();

  function handleConfirm() {
    if (!matches) return;
    deleteClient.mutate(client);
  }

  return (
    <LuxConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Excluir paciente"
      description={
        <>
          <strong>{client.full_name}</strong> sai das listas e não acessa mais o sistema. O
          histórico de atendimentos e o prontuário continuam guardados, como exige a lei. Para
          confirmar, digite o nome completo do paciente.
        </>
      }
      confirmLabel="Excluir paciente"
      pendingLabel="Excluindo..."
      cancelLabel="Cancelar"
      destructive
      pending={deleteClient.isPending || deleteClient.isSuccess}
      confirmDisabled={!matches}
      onConfirm={handleConfirm}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirm-delete-name">Nome do paciente</Label>
        <Input
          id="confirm-delete-name"
          value={confirmName}
          onChange={(e) => setConfirmName(e.target.value)}
          placeholder={client.full_name}
          autoComplete="off"
        />
      </div>
    </LuxConfirmDialog>
  );
}
