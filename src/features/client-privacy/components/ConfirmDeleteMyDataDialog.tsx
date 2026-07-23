"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button, Input, Label } from "@/shared/ui";

interface Props {
  onConfirm: () => Promise<void>;
  onClose: () => void;
  isPending: boolean;
}

const CONFIRM_WORD = "EXCLUIR";

export function ConfirmDeleteMyDataDialog({ onConfirm, onClose, isPending }: Props) {
  const [confirmText, setConfirmText] = useState("");
  const matches = confirmText.trim().toUpperCase() === CONFIRM_WORD;

  async function handleConfirm() {
    if (!matches) return;
    try {
      await onConfirm();
      onClose();
    } catch {
      // Erro já tratado via toast no onError da mutation.
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-background p-6 shadow-xl">
          <Dialog.Title className="mb-2 text-lg font-semibold">
            Solicitar exclusão dos meus dados
          </Dialog.Title>
          <Dialog.Description className="mb-4 text-sm text-neutral-600">
            Esta solicitação é <strong>irreversível</strong>. Ao ser executada, seus dados pessoais
            são anonimizados e dissociados dos prontuários. O <strong>histórico clínico é retido</strong>{" "}
            por obrigação legal de guarda, mas deixa de ser identificável como seu. Para confirmar,
            digite <strong>{CONFIRM_WORD}</strong>.
          </Dialog.Description>

          <div className="mb-5 flex flex-col gap-1.5">
            <Label htmlFor="confirm-delete">Confirmação</Label>
            <Input
              id="confirm-delete"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={CONFIRM_WORD}
              autoComplete="off"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={isPending}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleConfirm} disabled={!matches || isPending}>
              {isPending ? "Enviando..." : "Solicitar exclusão"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
