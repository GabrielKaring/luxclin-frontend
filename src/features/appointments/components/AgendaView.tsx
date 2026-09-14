"use client";

import { useMemo, useState } from "react";
import { CalendarPlus } from "lucide-react";
import {
  Button,
  LuxAccessDenied,
  LuxConflictBanner,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRetryButton,
} from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { useProfessionalOptions } from "@/shared/api/lookups";
import { useAgenda } from "@/shared/hooks/useAgenda";
import { useAppointmentsInReview, useConfirmAppointment } from "../hooks/useAppointments";
import { todayDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { isForbidden } from "@/shared/lib/appointments/errors";
import { failureMessage, isUserRetryable } from "@/shared/lib/http-error";
import { AgendaToolbar } from "./AgendaToolbar";
import { AgendaGrid } from "./AgendaGrid";
import { NewAppointmentDrawer, type AppointmentPrefill } from "./NewAppointmentDrawer";
import { AppointmentDetailsDrawer } from "./AppointmentDetailsDrawer";
import { EditAppointmentDrawer } from "./EditAppointmentDrawer";

interface AgendaViewProps {
  canManage: boolean;
  canOpenMedicalRecord?: boolean;
}

function shortDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function fullDate(date: string): string {
  const label = new Date(`${date}T00:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

  return label.charAt(0).toUpperCase() + label.slice(1);
}

function describeDay(date: string, total: number): string {
  const day = fullDate(date);

  if (total === 0) return `${day} · nenhum agendamento`;

  return total === 1 ? `${day} · 1 agendamento` : `${day} · ${total} agendamentos`;
}

function describeInReview(count: number, firstDate: string): string {
  const when = shortDate(firstDate);
  return count === 1
    ? `1 agendamento está em revisão, em ${when}.`
    : `${count} agendamentos estão em revisão. O primeiro é em ${when}.`;
}

export function AgendaView({ canManage, canOpenMedicalRecord }: Readonly<AgendaViewProps>) {
  const timeZone = useClinicTimezone();
  const [date, setDate] = useState(() => todayDate(timeZone));
  const [professionalId, setProfessionalId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [prefill, setPrefill] = useState<AppointmentPrefill | undefined>();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Appointment | null>(null);

  const { data: professionals = [] } = useProfessionalOptions({ enabled: canManage });
  const { data, isPending, isFetching, error, refetch } = useAgenda(date, professionalId);
  const appointments = useMemo(() => data ?? [], [data]);
  const { data: inReview } = useAppointmentsInReview(professionalId, { enabled: canManage });
  const confirm = useConfirmAppointment();
  const review = inReview?.firstDate
    ? { count: inReview.count, firstDate: inReview.firstDate }
    : null;
  const [confirmingIds, setConfirmingIds] = useState<ReadonlySet<string>>(new Set());

  const selected = useMemo(
    () => appointments.find((a) => a.id === selectedId) ?? null,
    [appointments, selectedId],
  );

  const columns = useMemo(
    () => (professionalId ? professionals.filter((p) => p.id === professionalId) : professionals),
    [professionals, professionalId],
  );

  function openCreate(next?: AppointmentPrefill) {
    setPrefill(next);
    setCreateOpen(true);
  }

  async function confirmPresence(appointment: Appointment) {
    setConfirmingIds((current) => new Set(current).add(appointment.id));
    try {
      await confirm.mutateAsync(appointment.id);
    } catch {
      // A mensagem de erro já é exibida pelo hook.
    } finally {
      setConfirmingIds((current) => {
        const next = new Set(current);
        next.delete(appointment.id);
        return next;
      });
    }
  }

  function openEdit(appointment: Appointment) {
    setSelectedId(null);
    setEditing(appointment);
  }

  // Data e horário ficam de fora: o intervalo liberado pelo faltoso já passou na maioria
  // dos casos, e a criação exige antecedência mínima.
  function openReschedule(appointment: Appointment) {
    setSelectedId(null);
    openCreate({
      patientId: appointment.patient_id,
      patientName: appointment.patient_name,
      procedureId: appointment.procedure_id,
      procedureName: appointment.procedure_name,
      professionalId: appointment.professional_id,
    });
  }

  if (isForbidden(error)) {
    return (
      <div>
        <LuxPageHeader title="Agenda" />
        <LuxAccessDenied message="Seu perfil não tem acesso à agenda da clínica. Fale com um administrador se precisar dele." />
      </div>
    );
  }

  return (
    <div>
      <LuxPageHeader
        title="Agenda"
        subtitle={data ? describeDay(date, appointments.length) : fullDate(date)}
        actions={
          canManage && (
            <Button onClick={() => openCreate()}>
              <CalendarPlus className="size-4" />
              Novo agendamento
            </Button>
          )
        }
      />

      <div className="space-y-6">
        {review && (
          <LuxConflictBanner
            title="Agendamentos precisam de revisão"
            message={describeInReview(review.count, review.firstDate)}
            resolveLabel="Ir para a data"
            onResolve={() => setDate(review.firstDate)}
          />
        )}

        <div className="space-y-4">
          <AgendaToolbar
            date={date}
            onDateChange={setDate}
            professionalId={professionalId}
            onProfessionalChange={setProfessionalId}
            professionals={professionals}
          />

          {isPending && <LuxListSkeleton label="Carregando a agenda" rows={8} />}

          {!isPending && error && !data && (
            <LuxLoadFailed
              title="Não foi possível carregar a agenda"
              message={failureMessage(error)}
              action={
                isUserRetryable(error) ? (
                  <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
                ) : undefined
              }
            />
          )}

          {!isPending && data && (
            <AgendaGrid
              date={date}
              appointments={appointments}
              professionals={columns}
              onSelectSlot={canManage ? openCreate : undefined}
              onSelectAppointment={(appointment) => setSelectedId(appointment.id)}
              onConfirmPresence={canManage ? confirmPresence : undefined}
              confirmingIds={confirmingIds}
            />
          )}
        </div>
      </div>

      <NewAppointmentDrawer open={createOpen} onOpenChange={setCreateOpen} prefill={prefill} />
      <AppointmentDetailsDrawer
        appointment={selected}
        open={selected !== null}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onEdit={canManage ? openEdit : undefined}
        onReschedule={canManage ? openReschedule : undefined}
        canManage={canManage}
        canOpenMedicalRecord={canOpenMedicalRecord}
      />
      <EditAppointmentDrawer
        appointment={editing}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
    </div>
  );
}
