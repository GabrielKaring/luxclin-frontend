"use client";

import { useEffect, useState } from "react";
import { Clock, User, DoorOpen, Stethoscope } from "lucide-react";
import { LuxConfirmDialog, LuxDrawer, LuxStatusBadge, Label, Separator } from "@/shared/ui";
import { allowsMedicalRecord, type Appointment } from "@/shared/types/appointment";
import { canConfirmPresence, canMarkNoShow } from "../lib/eligibility";
import {
  useCancelAppointment,
  useCheckInAppointment,
  useConfirmAppointment,
  useMarkNoShow,
} from "../hooks/useAppointments";
import { AppointmentCancelForm } from "./AppointmentCancelForm";
import { AppointmentDetailsActions } from "./AppointmentDetailsActions";

interface AppointmentDetailsDrawerProps {
  appointment: Appointment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (appointment: Appointment) => void;
  onReschedule?: (appointment: Appointment) => void;
  canManage: boolean;
  canOpenMedicalRecord?: boolean;
}

function recordHref(appointment: Appointment): string {
  const params = new URLSearchParams({ appointment: appointment.id });
  return `/patients/${appointment.patient_id}/records?${params}`;
}

function formatDay(appointment: Appointment): string {
  return new Date(appointment.scheduled_at).toLocaleDateString("pt-BR");
}

function formatRange(appointment: Appointment): string {
  const start = new Date(appointment.scheduled_at);
  const opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };
  const startStr = start.toLocaleTimeString("pt-BR", opts);
  if (!appointment.ends_at) return startStr;
  const endStr = new Date(appointment.ends_at).toLocaleTimeString("pt-BR", opts);
  return `${startStr} – ${endStr}`;
}

export function AppointmentDetailsDrawer({
  appointment,
  open,
  onOpenChange,
  onEdit,
  onReschedule,
  canManage,
  canOpenMedicalRecord,
}: Readonly<AppointmentDetailsDrawerProps>) {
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
  const statusIsOpen = appointment.status === "scheduled" || appointment.status === "confirmed";
  const isActionable = canManage && !isPast && statusIsOpen;

  const showEdit = !!onEdit && isActionable && new Date(appointment.scheduled_at) > new Date();
  const showConfirm = canManage && canConfirmPresence(appointment);
  const showNoShow = canManage && canMarkNoShow(appointment);
  const showReschedule = !!onReschedule && canManage && appointment.status === "no_show";

  const showRecord = !!canOpenMedicalRecord && allowsMedicalRecord(appointment.status);

  async function handleCancel() {
    if (!appointment) return;
    try {
      await cancel.mutateAsync({ id: appointment.id, reason });
      onOpenChange(false);
    } catch {
      // A mensagem de erro já é exibida pelo hook.
    }
  }

  async function handleCheckIn() {
    if (!appointment) return;
    try {
      await checkIn.mutateAsync(appointment.id);
      onOpenChange(false);
    } catch {
      // A mensagem de erro já é exibida pelo hook.
    }
  }

  async function handleConfirm() {
    if (!appointment) return;
    try {
      await confirm.mutateAsync(appointment.id);
    } catch {
      // A mensagem de erro já é exibida pelo hook.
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
      // A mensagem de erro já é exibida pelo hook.
    }
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={appointment.patient_name ?? "Agendamento"}
      subtitle={formatRange(appointment)}
      footer={
        <AppointmentDetailsActions
          recordHref={showRecord ? recordHref(appointment) : undefined}
          isActionable={isActionable}
          showEdit={showEdit}
          showConfirm={showConfirm}
          showNoShow={showNoShow}
          showReschedule={showReschedule}
          confirming={confirm.isPending}
          checkingIn={checkIn.isPending}
          onEdit={() => onEdit?.(appointment)}
          onConfirm={handleConfirm}
          onNoShow={() => setMarkingNoShow(true)}
          onReschedule={() => onReschedule?.(appointment)}
          onCheckIn={handleCheckIn}
          onCancel={() => setCancelling(true)}
          onClose={() => onOpenChange(false)}
        />
      }
    >
      <div className="flex items-center gap-2">
        <LuxStatusBadge status={appointment.status} />
        {isPast && !showNoShow && <span className="text-caption">Somente leitura</span>}
      </div>

      <Separator />

      <dl className="flex flex-col gap-3 text-sm">
        <Detail icon={<Clock className="size-4" />} label="Horário" value={formatRange(appointment)} />
        <Detail icon={<Stethoscope className="size-4" />} label="Procedimento" value={appointment.procedure_name} />
        <Detail icon={<User className="size-4" />} label="Profissional" value={appointment.professional_name} />
        <Detail icon={<DoorOpen className="size-4" />} label="Sala" value={appointment.room_name} />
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
              {appointment.patient_name ?? "O paciente"} — {formatDay(appointment)}, {formatRange(appointment)}.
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

function Detail({
  icon,
  label,
  value,
}: Readonly<{ icon: React.ReactNode; label: string; value?: string }>) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-neutral-400">{icon}</span>
      <dt className="text-neutral-500 w-28">{label}</dt>
      <dd className="text-neutral-800 flex-1">{value ?? "—"}</dd>
    </div>
  );
}
