"use client";

import { useState } from "react";
import { CalendarOff, Pencil, Trash2 } from "lucide-react";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import {
  Button,
  LuxBadge,
  LuxConfirmDialog,
  LuxEmptyState,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import type { ProfessionalAbsence } from "@/shared/types/professional";
import { useDeleteAbsence, useProfessionalAbsences } from "../hooks/useProfessionalAbsences";
import { absencePeriodLabel, isAllDayAbsence } from "../lib/absences";

interface AbsenceListProps {
  professionalId: string;
  onEdit: (absence: ProfessionalAbsence) => void;
}

export function AbsenceList({ professionalId, onEdit }: Readonly<AbsenceListProps>) {
  const timeZone = useClinicTimezone();
  const absences = useProfessionalAbsences(professionalId);
  const remove = useDeleteAbsence(professionalId);
  const [deleteTarget, setDeleteTarget] = useState<ProfessionalAbsence | null>(null);

  async function confirmDelete() {
    if (!deleteTarget) return;

    const succeeded = await remove.mutateAsync(deleteTarget.id).then(
      () => true,
      () => false,
    );
    if (succeeded) setDeleteTarget(null);
  }

  if (absences.isPending) return <LuxListSkeleton label="Carregando ausências" rows={3} />;

  if (absences.isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar as ausências"
        action={<LuxRetryButton isFetching={absences.isFetching} onRetry={absences.refetch} />}
      />
    );
  }

  if (absences.data.length === 0) {
    return (
      <LuxEmptyState
        icon={<CalendarOff className="size-6" />}
        title="Nenhuma ausência registrada"
        message="Registre férias, folgas e afastamentos para bloquear a agenda do profissional no período."
      />
    );
  }

  return (
    <>
      <ul aria-label="Ausências" className="divide-y divide-neutral-100 rounded-md border border-neutral-200">
        {absences.data.map((absence) => {
          const period = absencePeriodLabel(absence, timeZone);

          return (
            <li key={absence.id} className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="lux-num text-body-sm font-medium">{period}</span>
                  {isAllDayAbsence(absence, timeZone) && (
                    <LuxBadge variant="neutral">Dia inteiro</LuxBadge>
                  )}
                </div>
                {absence.reason && (
                  <p className="text-body-sm mt-0.5 text-neutral-600">{absence.reason}</p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar ausência de ${period}`}
                onClick={() => onEdit(absence)}
              >
                <Pencil className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Excluir ausência de ${period}`}
                className="text-danger-fg hover:text-danger-fg"
                disabled={remove.isPending}
                onClick={() => setDeleteTarget(absence)}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          );
        })}
      </ul>

      <LuxConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir ausência"
        description={
          <>
            A ausência de <strong>{deleteTarget && absencePeriodLabel(deleteTarget, timeZone)}</strong>{" "}
            é removida e o profissional volta a aceitar agendamentos no período.
          </>
        }
        confirmLabel="Excluir"
        pendingLabel="Excluindo..."
        destructive
        pending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </>
  );
}
