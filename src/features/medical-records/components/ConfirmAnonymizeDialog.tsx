"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button, Input, Label } from "@/shared/ui";

interface Props {
  onConfirm: () => Promise<void>;
  onClose: () => void;
  isPending: boolean;
}

const CONFIRM_WORD = "ANONIMIZAR";

export function ConfirmAnonymizeDialog({ onConfirm, onClose, isPending }: Readonly<Props>) {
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
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-6 shadow-xl">
          <Dialog.Title className="mb-2 text-lg font-semibold">Anonimizar prontuários</Dialog.Title>
          <Dialog.Description className="mb-4 text-sm text-neutral-600">
            Esta ação é <strong>irreversível</strong>. Os dados pessoais do titular são dissociados
            dos prontuários e as fotos são removidas do armazenamento. O conteúdo clínico é{" "}
            <strong>preservado</strong> por obrigação legal de guarda. Para confirmar, digite{" "}
            <strong>{CONFIRM_WORD}</strong>.
          </Dialog.Description>

          <div className="mb-5 flex flex-col gap-1.5">
            <Label htmlFor="confirm-anonymize">Confirmação</Label>
            <Input
              id="confirm-anonymize"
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
              {isPending ? "Anonimizando..." : "Anonimizar"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
