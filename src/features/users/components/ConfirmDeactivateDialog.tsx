"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { Button } from "@/shared/ui";
import type { Usuario } from "@/shared/types/user";
import type { UsuarioRole } from "@/shared/types/user";
import { useUpdateUsuario } from "../hooks/useUsuarios";

interface Props {
  usuario: Usuario;
  onClose: () => void;
}

export function ConfirmDeactivateDialog({ usuario, onClose }: Props) {
  const updateMutation = useUpdateUsuario();

  async function handleConfirm() {
    try {
      await updateMutation.mutateAsync({
        id: usuario.id,
        data: {
          name: usuario.name,
          role: (usuario.roles[0] as UsuarioRole) ?? "professional",
          is_active: false,
        },
      });
      toast.success(`${usuario.name} foi desativado.`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao desativar usuário.");
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg bg-background p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold mb-2">
            Desativar usuário
          </Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground mb-6">
            Tem certeza que deseja desativar{" "}
            <strong className="text-foreground">{usuario.name}</strong>? O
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
      </Dialog.Portal>
    </Dialog.Root>
  );
}
