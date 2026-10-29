"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, User, DoorOpen, Mail, Stethoscope } from "lucide-react";
import { LuxConfirmDialog, LuxConflictBanner, LuxDrawer, LuxStatusBadge, Label, Separator } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { isOpen } from "@/shared/lib/appointments/eligibility";
import { canConfirmPresence, canMarkNoShow } from "../lib/eligibility";
import { reminderLabel } from "../lib/reminder";
import { useCheckInAppointment } from "@/shared/hooks/useCheckInAppointment";
import {
  useCancelAppointment,
  useConfirmAppointment,
  useMarkNoShow,
} from "../hooks/useAppointments";
import { AppointmentCancelForm } from "./AppointmentCancelForm";
import { AppointmentDetailRow } from "./AppointmentDetailRow";
import { AppointmentDetailsActions } from "./AppointmentDetailsActions";
import { calendarDate, formatTime, safeTimeZone, todayDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";

interface AppointmentDetailsDrawerProps {
  appointment: Appointment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (appointment: Appointment) => void;
  onReschedule?: (appointment: Appointment) => void;
}

function formatDay(appointment: Appointment, timeZone?: string): string {
  return new Date(appointment.scheduled_at).toLocaleDateString("pt-BR", {
    timeZone: safeTimeZone(timeZone),
  });
}

function formatRange(appointment: Appointment, timeZone?: string): string {
  const startStr = formatTime(appointment.scheduled_at, timeZone);
  if (!appointment.ends_at) return startStr;

  return `${startStr} – ${formatTime(appointment.ends_at, timeZone)}`;
}

export function AppointmentDetailsDrawer({
  appointment,
  open,
  onOpenChange,
  onEdit,
  onReschedule,
}: Readonly<AppointmentDetailsDrawerProps>) {
  const canCreate = useCan("appointments.create");
  const canEdit = useCan("appointments.edit");
  const canCheckIn = useCan("appointments.check-in");
  const canOpenMedicalRecord = useCan("medical-records.view");
  const timeZone = useClinicTimezone();
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [markingNoShow, setMarkingNoShow] = useState(false);
  const checkIn = useCheckInAppointment();
  const cancel = useCancelAppointment();
  const confirm = useConfirmAppointment();
  const noShow = useMarkNoShow();

  useEffect(() => {
    if (open) {
      setReason("");
      setCancelling(false);
      setMarkingNoShow(false);
    }
  }, [open, appointment?.id]);

  if (!appointment) return null;

  const isPast = new Date(appointment.ends_at ?? appointment.scheduled_at) < new Date();
  const isUpcoming = !isPast && isOpen(appointment);
  const isToday = calendarDate(appointment.scheduled_at, timeZone) === todayDate(timeZone);
  const startsLater = new Date(appointment.scheduled_at) > new Date();
  const sessionHref = `/appointments/${encodeURIComponent(appointment.id)}/session`;

  const showCheckIn = canCheckIn && isOpen(appointment) && (!isPast || isToday);
  const showCancel = canEdit && isUpcoming;
  const showEdit = !!onEdit && canEdit && isUpcoming && startsLater;
  const showConfirm = canEdit && canConfirmPresence(appointment);
  const showNoShow = canEdit && canMarkNoShow(appointment);
  const showReschedule = !!onReschedule && canCreate && appointment.status === "no_show";
  const showSession = canOpenMedicalRecord && (!isOpen(appointment) || isToday);

  async function handleCancel() {
    if (!appointment) return;
    try {
      await cancel.mutateAsync({ id: appointment.id, reason });
      onOpenChange(false);
    } catch {
    }
  }

  async function handleCheckIn() {
    if (!appointment) return;
    try {
      await checkIn.mutateAsync(appointment.id);
      if (canOpenMedicalRecord) router.push(sessionHref);
      else onOpenChange(false);
    } catch {
    }
  }

  async function handleConfirm() {
    if (!appointment) return;
    try {
      await confirm.mutateAsync(appointment.id);
    } catch {
    }
  }

  async function handleNoShow() {
    if (!appointment) return;
    try {
      await noShow.mutateAsync(appointment.id);
      // Fecha o diálogo antes do drawer: o reset por efeito só roda na reabertura, e o próximo
      // agendamento selecionado renderizaria o diálogo aberto por um frame.
      setMarkingNoShow(false);
      onOpenChange(false);
    } catch {
    }
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={appointment.patient_name ?? "Agendamento"}
      subtitle={formatRange(appointment, timeZone)}
      footerGrid
      footer={
        !cancelling && (
          <AppointmentDetailsActions
            status={appointment.status}
            sessionHref={showSession ? sessionHref : undefined}
            showCheckIn={showCheckIn}
            showEdit={showEdit}
            showConfirm={showConfirm}
            showReschedule={showReschedule}
            showCancel={showCancel}
            showNoShow={showNoShow}
            confirming={confirm.isPending}
            checkingIn={checkIn.isPending}
            onEdit={() => onEdit?.(appointment)}
            onConfirm={handleConfirm}
            onReschedule={() => onReschedule?.(appointment)}
            onCheckIn={handleCheckIn}
            onNoShow={() => setMarkingNoShow(true)}
            onCancel={() => setCancelling(true)}
            onClose={() => onOpenChange(false)}
          />
        )
      }
    >
      <div className="flex items-center gap-2">
        <LuxStatusBadge status={appointment.status} />
        {isPast && !showNoShow && !showCheckIn && <span className="text-caption">Somente leitura</span>}
      </div>

      {appointment.review_reason && (
        <LuxConflictBanner title="Motivo da revisão" message={appointment.review_reason} />
      )}

      <Separator />

      <dl className="flex flex-col gap-3 text-sm">
        <AppointmentDetailRow icon={<Clock className="size-4" />} label="Horário" value={formatRange(appointment, timeZone)} />
        <AppointmentDetailRow icon={<Stethoscope className="size-4" />} label="Procedimento" value={appointment.procedure_name} />
        <AppointmentDetailRow icon={<User className="size-4" />} label="Profissional" value={appointment.professional_name} />
        <AppointmentDetailRow icon={<DoorOpen className="size-4" />} label="Sala" value={appointment.room_name} />
        {appointment.reminder && <AppointmentDetailRow icon={<Mail className="size-4" />} label="Lembrete" value={reminderLabel(appointment.reminder, timeZone)} />}
      </dl>

      {appointment.notes && (
        <>
          <Separator />
          <div>
            <Label>Observações</Label>
            <p className="text-sm text-neutral-600 mt-1">{appointment.notes}</p>
          </div>
        </>
      )}

      {cancelling && (
        <AppointmentCancelForm
          reason={reason}
          onReasonChange={setReason}
          pending={cancel.isPending}
          onBack={() => setCancelling(false)}
          onConfirm={handleCancel}
        />
      )}

      <LuxConfirmDialog
        open={markingNoShow}
        onOpenChange={setMarkingNoShow}
        title="Marcar falta"
        description={
          <>
            <p>
              {appointment.patient_name ?? "O paciente"} — {formatDay(appointment, timeZone)}, {formatRange(appointment, timeZone)}.
            </p>
            <p className="mt-2">O registro de falta não pode ser desfeito.</p>
          </>
        }
        confirmLabel="Marcar falta"
        pendingLabel="Marcando..."
        destructive
        pending={noShow.isPending}
        onConfirm={handleNoShow}
      />
    </LuxDrawer>
  );
}
