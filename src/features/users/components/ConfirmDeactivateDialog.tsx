"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { Button } from "@/shared/ui";
import { toStaffRole, type User } from "@/shared/types/user";
import { useUpdateUser } from "../hooks/useUsers";

interface Props {
  user: User;
  onClose: () => void;
}

export function ConfirmDeactivateDialog({ user, onClose }: Readonly<Props>) {
  const updateMutation = useUpdateUser();

  async function handleConfirm() {
    try {
      await updateMutation.mutateAsync({
        id: user.id,
        data: {
          name: user.name,
          role: toStaffRole(user.roles[0]),
          is_active: false,
        },
      });
      toast.success(`${user.name} foi desativado.`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao desativar usuário.");
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-slot="overlay" className="fixed inset-0 bg-black/50 z-40" />
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
          <Dialog.Content data-slot="dialog-content" className="pointer-events-auto w-full max-w-sm rounded-lg bg-white p-6 shadow-xl">
          <Dialog.Title className="text-h2 mb-2">
            Desativar usuário
          </Dialog.Title>
          <Dialog.Description className="text-sm text-neutral-600 mb-6">
            Tem certeza que deseja desativar{" "}
            <strong className="text-neutral-800">{user.name}</strong>? O
            usuário não conseguirá mais fazer login, mas seus dados históricos
            serão preservados.
          </Dialog.Description>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={updateMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? "Desativando..." : "Desativar"}
            </Button>
          </div>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
