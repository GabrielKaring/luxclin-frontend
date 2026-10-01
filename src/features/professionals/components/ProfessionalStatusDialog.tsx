"use client";

import { LuxConfirmDialog } from "@/shared/ui";
import type { Professional } from "@/shared/types/professional";
import { useSetProfessionalActive } from "../hooks/useProfessionalMutations";

interface ProfessionalStatusDialogProps {
  professional: Professional;
  onClose: () => void;
}

function reviewWarning(count: number): string | null {
  if (count <= 0) return null;

  return count === 1
    ? "1 agendamento futuro irá para revisão. Reativar o profissional não o devolve."
    : `${count} agendamentos futuros irão para revisão. Reativar o profissional não os devolve.`;
}

export function ProfessionalStatusDialog({
  professional,
  onClose,
}: Readonly<ProfessionalStatusDialogProps>) {
  const setActive = useSetProfessionalActive();
  const deactivating = professional.is_active;
  const warning = deactivating ? reviewWarning(professional.upcoming_appointments_count) : null;

  async function confirm() {
    const succeeded = await setActive
      .mutateAsync({ id: professional.id, isActive: !deactivating })
      .then(
        () => true,
        () => false,
      );
    if (succeeded) onClose();
  }

  return (
    <LuxConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={deactivating ? "Desativar profissional" : "Reativar profissional"}
      description={
        <div className="space-y-2">
          <p>
            <strong>{professional.name}</strong>{" "}
            {deactivating
              ? "deixa de ser oferecido na agenda e não recebe novos agendamentos."
              : "volta a ser oferecido na agenda."}
          </p>
          {warning && <p className="font-medium text-warning-fg">{warning}</p>}
        </div>
      }
      confirmLabel={deactivating ? "Desativar" : "Reativar"}
      pendingLabel={deactivating ? "Desativando..." : "Reativando..."}
      destructive={deactivating}
      pending={setActive.isPending}
      onConfirm={confirm}
    />
  );
}
