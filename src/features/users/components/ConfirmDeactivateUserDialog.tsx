"use client";

import { LuxConfirmDialog } from "@/shared/ui";
import type { User } from "@/shared/types/user";

interface Props {
  user: User;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDeactivateUserDialog({
  user,
  pending,
  onConfirm,
  onClose,
}: Readonly<Props>) {
  return (
    <LuxConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Desativar usuário"
      description={
        <>
          <strong>{user.name}</strong> perde o acesso ao sistema na hora.
        </>
      }
      confirmLabel="Desativar"
      pendingLabel="Desativando..."
      cancelLabel="Cancelar"
      destructive
      pending={pending}
      onConfirm={onConfirm}
    />
  );
}
