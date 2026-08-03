"use client";

import { useState } from "react";
import { AlertTriangle, Clock, GitCompare, UserX } from "lucide-react";
import { Button, LuxEmptyState } from "@/shared/ui";
import { usePatientTimeline } from "../hooks/useMedicalRecords";
import { PatientNotFoundError } from "../lib/errors";
import { CompareModal } from "./CompareModal";
import { TimelineEntryCard } from "./TimelineEntryCard";

const COMPARABLE_SESSIONS = 2;

interface PatientTimelineProps {
  patientId: string;
}

export function PatientTimeline({ patientId }: Readonly<PatientTimelineProps>) {
  const { data: entries, isLoading, isError, error, refetch } = usePatientTimeline(patientId);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparePair, setComparePair] = useState<[string, string] | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);

  function toggleSelected(entryId: string, selected: boolean) {
    setSelectedIds((current) => {
      if (!selected) return current.filter((id) => id !== entryId);
      if (current.length >= COMPARABLE_SESSIONS) return current;
      return [...current, entryId];
    });
  }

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

  const selected = entries
    .filter((entry) => selectedIds.includes(entry.id))
    .sort((a, b) => a.date.localeCompare(b.date));
  const selectionComplete = selected.length === COMPARABLE_SESSIONS;

  function openCompare() {
    setComparePair([selected[0].id, selected[1].id]);
    setCompareOpen(true);
  }

  return (
    <div className="flex flex-col gap-3">
      <span className="text-body-sm font-medium text-neutral-700">
        {entries.length} atendimento(s)
      </span>

      {entries.map((entry) => (
        <TimelineEntryCard
          key={entry.id}
          entry={entry}
          selected={selectedIds.includes(entry.id)}
          selectionDisabled={selectionComplete}
          onSelectedChange={(checked) => toggleSelected(entry.id, checked)}
        />
      ))}

      {selected.length > 0 && (
        <div className="sticky bottom-0 flex items-center justify-between gap-3 rounded-lg border border-neutral-100 bg-white p-3 shadow-sm dark:bg-neutral-900">
          <span id="compare-selection-hint" className="text-body-sm text-neutral-600">
            {selectionComplete
              ? "2 sessões selecionadas — desmarque uma para trocar"
              : "Selecione mais uma sessão"}
          </span>
          <Button
            size="sm"
            disabled={!selectionComplete}
            aria-describedby="compare-selection-hint"
            onClick={openCompare}
          >
            <GitCompare className="size-4" /> Comparar sessões
          </Button>
        </div>
      )}

      {comparePair && (
        <CompareModal
          open={compareOpen}
          onOpenChange={setCompareOpen}
          patientId={patientId}
          sessionAId={comparePair[0]}
          sessionBId={comparePair[1]}
        />
      )}
    </div>
  );
}
