"use client";

import { useState } from "react";
import { Input, Label, LuxConfirmDialog } from "@/shared/ui";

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
      title="Anonimizar prontuários"
      description={
        <>
          Esta ação é <strong>irreversível</strong>. Os dados pessoais do titular são dissociados
          dos prontuários e as fotos são removidas do armazenamento. O conteúdo clínico é{" "}
          <strong>preservado</strong> por obrigação legal de guarda. Para confirmar, digite{" "}
          <strong>{CONFIRM_WORD}</strong>.
        </>
      }
      confirmLabel="Anonimizar"
      pendingLabel="Anonimizando..."
      cancelLabel="Cancelar"
      destructive
      pending={isPending}
      confirmDisabled={!matches}
      onConfirm={handleConfirm}
    >
      <div className="mb-1 flex flex-col gap-1.5">
        <Label htmlFor="confirm-anonymize">Confirmação</Label>
        <Input
          id="confirm-anonymize"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder={CONFIRM_WORD}
          autoComplete="off"
        />
      </div>
    </LuxConfirmDialog>
  );
}
