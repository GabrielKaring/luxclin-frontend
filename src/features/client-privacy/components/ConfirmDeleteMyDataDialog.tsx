"use client";

import { useState } from "react";
import { Input, Label, LuxConfirmDialog } from "@/shared/ui";

interface Props {
  onConfirm: () => Promise<void>;
  onClose: () => void;
  isPending: boolean;
}

const CONFIRM_WORD = "EXCLUIR";

export function ConfirmDeleteMyDataDialog({ onConfirm, onClose, isPending }: Readonly<Props>) {
  const [confirmText, setConfirmText] = useState("");
  const matches = confirmText.trim().toUpperCase() === CONFIRM_WORD;

  async function handleConfirm() {
    if (!matches) return;
    const succeeded = await onConfirm().then(
      () => true,
      () => false,
    );
    if (succeeded) onClose();
  }

  return (
    <LuxConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Solicitar exclusão dos meus dados"
      description={
        <>
          Esta solicitação é <strong>irreversível</strong>. Ao ser executada, seus dados pessoais
          são anonimizados e dissociados dos prontuários. O <strong>histórico clínico é retido</strong>{" "}
          por obrigação legal de guarda, mas deixa de ser identificável como seu. Para confirmar,
          digite <strong>{CONFIRM_WORD}</strong>.
        </>
      }
      confirmLabel="Solicitar exclusão"
      pendingLabel="Enviando..."
      cancelLabel="Cancelar"
      destructive
      pending={isPending}
      confirmDisabled={!matches}
      onConfirm={handleConfirm}
    >
      <div className="mb-1 flex flex-col gap-1.5">
        <Label htmlFor="confirm-delete">Confirmação</Label>
        <Input
          id="confirm-delete"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder={CONFIRM_WORD}
          autoComplete="off"
        />
      </div>
    </LuxConfirmDialog>
  );
}
