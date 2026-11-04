"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Play } from "lucide-react";
import { useAppointment } from "@/shared/hooks/useAppointment";
import { useCheckInAppointment } from "@/shared/hooks/useCheckInAppointment";
import { isOpen } from "@/shared/lib/appointments/eligibility";
import { agendaAppointmentHref } from "@/shared/lib/appointments/links";
import { failureMessage, isForbidden, isNotFound } from "@/shared/lib/http-error";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";
import { allowsMedicalRecord, type Appointment } from "@/shared/types/appointment";
import type { FinalizedRecord } from "@/shared/types/medicalRecord";
import {
  Button,
  LuxBlockSkeleton,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRefreshFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { SessionAlerts } from "./SessionAlerts";
import { SessionHeader } from "./SessionHeader";
import { SessionLastVisit } from "./SessionLastVisit";
import { SessionRecord } from "./SessionRecord";
import { SessionSummary } from "./SessionSummary";
import {
  SessionAppointmentDenied,
  SessionNotFound,
  SessionWithoutAttendance,
} from "./SessionStates";

const SESSION_COLUMN = "mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-6";

const INK_ACTION =
  "w-full bg-ink-text text-ink hover:bg-ink-text/90 focus-visible:ring-ink-text focus-visible:ring-offset-ink sm:w-auto";

function withoutAttendance(appointment: Appointment): boolean {
  return appointment.status === "cancelled" || appointment.status === "no_show";
}

function useReturnsToMyDay(): boolean {
  const viewsDashboard = useCan("dashboard.view");
  const viewsOwn = useCan("appointments.view-own");

  return !viewsDashboard && viewsOwn;
}

function StartSessionButton({ appointmentId }: Readonly<{ appointmentId: string }>) {
  const checkIn = useCheckInAppointment();
  const starting = checkIn.isPending || checkIn.isSuccess;

  return (
    <Button
      type="button"
      size="lg"
      className={INK_ACTION}
      disabled={starting}
      onClick={() => checkIn.mutate(appointmentId)}
    >
      <Play aria-hidden />
      {starting ? "Iniciando atendimento…" : "Iniciar atendimento"}
    </Button>
  );
}

function BackToPatient({ patientId }: Readonly<{ patientId: string }>) {
  return (
    <Link
      href={`/patients/${encodeURIComponent(patientId)}`}
      className="inline-flex items-center gap-1.5 self-start text-body-sm text-neutral-600 hover:text-neutral-800 pointer-coarse:min-h-11"
    >
      <ArrowLeft className="size-4" />
      Voltar para a paciente
    </Link>
  );
}

interface SessionContentProps {
  appointment: Appointment;
  fromPatient: boolean;
  refreshError: React.ReactNode;
}

function SessionContent({ appointment, fromPatient, refreshError }: Readonly<SessionContentProps>) {
  const timeZone = useClinicTimezone();
  const canCheckIn = useCan("appointments.check-in");
  const toMyDay = useReturnsToMyDay();
  const startable = canCheckIn && isOpen(appointment);
  const [finalized, setFinalized] = useState<FinalizedRecord | null>(null);
  const agendaHref = agendaAppointmentHref(appointment.id, appointment.scheduled_at, timeZone);

  if (finalized) {
    return (
      <>
        {refreshError}
        <SessionSummary
          appointment={appointment}
          record={finalized}
          nextHref={toMyDay ? "/dashboard" : agendaHref}
        />
      </>
    );
  }

  return (
    <>
      {fromPatient && appointment.status === "completed" && (
        <BackToPatient patientId={appointment.patient_id} />
      )}

      {refreshError}

      <SessionHeader
        appointment={appointment}
        timeZone={timeZone}
        action={startable ? <StartSessionButton appointmentId={appointment.id} /> : undefined}
      />

      {withoutAttendance(appointment) && <SessionWithoutAttendance agendaHref={agendaHref} />}

      {allowsMedicalRecord(appointment.status) && (
        <>
          <SessionAlerts patientId={appointment.patient_id} />
          <SessionLastVisit
            patientId={appointment.patient_id}
            appointmentId={appointment.id}
            scheduledAt={appointment.scheduled_at}
          />
          <SessionRecord appointment={appointment} onFinalized={setFinalized} />
        </>
      )}
    </>
  );
}

interface RetryProps {
  error: unknown;
  isFetching: boolean;
  onRetry: () => void;
}

function SessionLoadError({ error, isFetching, onRetry }: Readonly<RetryProps>) {
  const toMyDay = useReturnsToMyDay();

  if (isNotFound(error)) return <SessionNotFound toMyDay={toMyDay} />;
  if (isForbidden(error)) return <SessionAppointmentDenied />;

  return (
    <LuxLoadFailed
      title="Não foi possível carregar o atendimento"
      message={failureMessage(error)}
      action={<LuxRetryButton size="lg" isFetching={isFetching} onRetry={onRetry} />}
    />
  );
}

function SessionRefreshError({ error, isFetching, onRetry }: Readonly<RetryProps>) {
  return (
    <LuxRefreshFailed
      failed={Boolean(error)}
      message="Não foi possível atualizar o atendimento."
      detail={failureMessage(error)}
      action={<LuxRetryButton size="lg" isFetching={isFetching} onRetry={onRetry} />}
    />
  );
}

interface SessionScreenProps {
  appointmentId: string;
  fromPatient: boolean;
}

export function SessionScreen({ appointmentId, fromPatient }: Readonly<SessionScreenProps>) {
  const { data, error, isFetching, refetch } = useAppointment(appointmentId, { enabled: true });
  const retry = { error, isFetching, onRetry: () => void refetch() };

  if (data) {
    return (
      <div className={SESSION_COLUMN}>
        <SessionContent
          appointment={data}
          fromPatient={fromPatient}
          refreshError={<SessionRefreshError {...retry} />}
        />
      </div>
    );
  }

  return (
    <div className={SESSION_COLUMN}>
      <LuxPageHeader title="Atendimento" />
      {error ? (
        <SessionLoadError {...retry} />
      ) : (
        <LuxBlockSkeleton label="Carregando o atendimento" className="h-52 rounded-panel" />
      )}
    </div>
  );
}
