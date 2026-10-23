"use client";

import { LuxConfirmDialog } from "@/shared/ui";
import type { User } from "@/shared/types/user";
import { useDeleteUser } from "../hooks/useUsers";

interface Props {
  user: User;
  onClose: () => void;
}

export function ConfirmDeleteUserDialog({ user, onClose }: Readonly<Props>) {
  const deleteUser = useDeleteUser();

  async function handleConfirm() {
    try {
      await deleteUser.mutateAsync(user);
      onClose();
    } catch {}
  }

  return (
    <LuxConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Excluir usuário"
      description={
        <>
          <strong>{user.name}</strong> sai das listas e não acessa mais o sistema. O histórico de
          atendimentos e o prontuário continuam guardados, como exige a lei.
        </>
      }
      confirmLabel="Excluir"
      pendingLabel="Excluindo..."
      cancelLabel="Cancelar"
      destructive
      pending={deleteUser.isPending}
      onConfirm={handleConfirm}
    />
  );
}
