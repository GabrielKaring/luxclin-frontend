"use client";

import { AlertTriangle, Clock, GitCompare, UserX } from "lucide-react";
import { Button, LuxEmptyState } from "@/shared/ui";
import { usePatientTimeline } from "../hooks/useMedicalRecords";
import { PatientNotFoundError } from "../lib/errors";
import { TimelineEntryCard } from "./TimelineEntryCard";

interface PatientTimelineProps {
  patientId: string;
  onCompare?: () => void;
}

export function PatientTimeline({ patientId, onCompare }: PatientTimelineProps) {
  const { data: entries, isLoading, isError, error, refetch } = usePatientTimeline(patientId);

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
    return (
      <LuxEmptyState
        icon={<AlertTriangle className="size-6" />}
        title="Não foi possível carregar o histórico"
        message="A linha do tempo não respondeu. Verifique a conexão e tente de novo."
        action={
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        }
      />
    );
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
        <span className="text-body-sm font-medium text-neutral-700">
          {entries.length} atendimento(s)
        </span>
        {onCompare && (
          <Button variant="outline" size="sm" onClick={onCompare}>
            <GitCompare className="size-4" /> Comparar
          </Button>
        )}
      </div>

      {entries.map((entry) => (
        <TimelineEntryCard key={entry.id} entry={entry} />
      ))}
    </div>
  );
}
