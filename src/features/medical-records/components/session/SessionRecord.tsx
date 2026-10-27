"use client";

import { useState } from "react";
import { useIsMutating, useMutationState } from "@tanstack/react-query";
import type { Appointment } from "@/shared/types/appointment";
import { LuxLinesSkeleton, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import { usePatientRecordForAppointment } from "../../hooks/useMedicalRecords";
import { SessionRecordEditor, type SessionFinalizeContext } from "./SessionRecordEditor";
import { SessionSection } from "./SessionSection";

function useDraftSaving(appointmentId: string) {
  const mutationKey = ["medical-records", "draft", appointmentId];
  const pending = useIsMutating({ mutationKey }) > 0;
  const paused = useMutationState({
    filters: { mutationKey, status: "pending" },
    select: (mutation) => mutation.state.isPaused,
  }).some(Boolean);

  return { pending, paused };
}

interface SessionRecordProps extends SessionFinalizeContext {
  appointment: Appointment;
}

export function SessionRecord({ appointment, ...finalizeContext }: Readonly<SessionRecordProps>) {
  const { data, error, fetchStatus, refetch } = usePatientRecordForAppointment(
    appointment.patient_id,
    appointment.id,
  );
  const draftSaving = useDraftSaving(appointment.id);

  const [editorMounted, setEditorMounted] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const recordSettled = data !== undefined && fetchStatus === "idle" && !draftSaving.pending && !error;
  if (recordSettled && !editorMounted) setEditorMounted(true);

  if (data === null && appointment.status !== "in_progress") {
    return <section aria-label="Registro do atendimento" className="flex flex-col gap-6" />;
  }

  if (data !== undefined && (editorMounted || recordSettled)) {
    return (
      <SessionRecordEditor
        appointment={appointment}
        record={data}
        reload={async () => (await refetch({ throwOnError: true })).data ?? null}
        {...finalizeContext}
      />
    );
  }

  const offline = fetchStatus === "paused" || draftSaving.paused;
  const failed = !offline && (Boolean(error) || retrying) && !draftSaving.pending;

  function retry() {
    setRetrying(true);
    void refetch().finally(() => setRetrying(false));
  }

  return (
    <SessionSection title="Registro do atendimento">
      {offline && (
        <LuxLoadFailed
          title="Sem conexão com a internet"
          message="O registro do atendimento aparece quando a conexão voltar."
        />
      )}
      {failed && (
        <LuxLoadFailed
          title="Não foi possível carregar o registro do atendimento"
          action={<LuxRetryButton size="lg" isFetching={retrying} onRetry={retry} />}
        />
      )}
      {!offline && !failed && (
        <LuxLinesSkeleton label="Carregando o registro do atendimento" />
      )}
    </SessionSection>
  );
}
