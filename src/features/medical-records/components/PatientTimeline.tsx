"use client";

import { Clock, GitCompare, ImageOff, UserX } from "lucide-react";
import { Button, LuxBadge, LuxEmptyState } from "@/shared/ui";
import { usePatientTimeline } from "../hooks/useMedicalRecords";
import { PatientNotFoundError } from "../lib/errors";

interface PatientTimelineProps {
  patientId: string;
  onCompare?: () => void;
}

export function PatientTimeline({ patientId, onCompare }: PatientTimelineProps) {
  const { data: entries, isLoading, isError, error } = usePatientTimeline(patientId);

  if (isLoading) {
    return <p className="text-body-sm text-neutral-500">Carregando histórico...</p>;
  }

  if (error instanceof PatientNotFoundError) {
    return (
      <LuxEmptyState
        icon={<UserX className="size-6" />}
        title="Paciente não encontrado"
        message="Ele pode não existir nesta clínica ou não estar entre os pacientes que você já atendeu."
      />
    );
  }

  if (isError) {
    return <p className="text-body-sm text-danger-fg">Não foi possível carregar o histórico.</p>;
  }

  if (!entries || entries.length === 0) {
    return (
      <LuxEmptyState
        icon={<Clock className="size-6" />}
        title="Nenhum atendimento registrado ainda"
        message="Os atendimentos com prontuário aparecerão aqui."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-body-sm font-medium text-neutral-700">{entries.length} atendimento(s)</span>
        {onCompare && (
          <Button variant="outline" size="sm" onClick={onCompare}>
            <GitCompare className="size-4" /> Comparar
          </Button>
        )}
      </div>

      {entries.map((entry) => (
        <article key={entry.id} className="rounded-lg border border-neutral-100 p-4">
          <header className="flex items-center justify-between">
            <div>
              <p className="text-body-sm font-medium text-neutral-800">
                {entry.procedure_name ?? "Atendimento"}
              </p>
              <p className="text-caption text-neutral-500">
                {new Date(entry.date).toLocaleDateString("pt-BR")}
                {entry.professional_name ? ` · ${entry.professional_name}` : ""}
              </p>
            </div>
            <LuxBadge variant={entry.status === "finalized" ? "success" : "warning"}>
              {entry.status === "finalized" ? "Finalizado" : "Rascunho"}
            </LuxBadge>
          </header>

          {entry.notes_summary && (
            <p className="mt-2 text-caption leading-relaxed text-neutral-600">{entry.notes_summary}</p>
          )}

          {entry.photos.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {entry.photos.map((photo) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={photo.id}
                  src={photo.thumbnail_url}
                  alt={`Foto ${photo.type}`}
                  className="h-14 w-14 rounded-md object-cover"
                />
              ))}
            </div>
          ) : (
            <p className="mt-3 flex items-center gap-1 text-caption text-neutral-400">
              <ImageOff className="size-3.5" /> Sem fotos
            </p>
          )}
        </article>
      ))}
    </div>
  );
}
