"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PlayCircle, XCircle, Clock, User, DoorOpen, Stethoscope, Pencil, FileText } from "lucide-react";
import {
  LuxDrawer,
  LuxStatusBadge,
  Button,
  Label,
  Separator,
  Textarea,
} from "@/shared/ui";
import { allowsMedicalRecord, type Appointment } from "@/shared/types/appointment";
import { useCancelAppointment, useCheckInAppointment } from "../hooks/useAppointments";

interface AppointmentDetailsDrawerProps {
  appointment: Appointment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (appointment: Appointment) => void;
  canOpenMedicalRecord?: boolean;
}

function recordHref(appointment: Appointment): string {
  const params = new URLSearchParams({ appointment: appointment.id, status: appointment.status });
  return `/patients/${appointment.patient_id}/records?${params}`;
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
  canOpenMedicalRecord,
}: Readonly<AppointmentDetailsDrawerProps>) {
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const checkIn = useCheckInAppointment();
  const cancel = useCancelAppointment();

  useEffect(() => {
    if (open) {
      setReason("");
      setCancelling(false);
    }
  }, [open, appointment?.id]);

  if (!appointment) return null;

  const isPast = new Date(appointment.ends_at ?? appointment.scheduled_at) < new Date();
  const statusIsOpen = appointment.status === "scheduled" || appointment.status === "confirmed";
  const isActionable = !isPast && statusIsOpen;

  const isEditable =
    !!onEdit && statusIsOpen && new Date(appointment.scheduled_at) > new Date();

  const showRecord = !!canOpenMedicalRecord && allowsMedicalRecord(appointment.status);

  async function handleCancel() {
    if (!appointment) return;
    await cancel.mutateAsync({ id: appointment.id, reason });
    onOpenChange(false);
  }

  async function handleCheckIn() {
    if (!appointment) return;
    await checkIn.mutateAsync(appointment.id);
    onOpenChange(false);
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={appointment.patient_name ?? "Agendamento"}
      subtitle={formatRange(appointment)}
      footer={
        <>
          {showRecord && (
            <Button variant="outline" asChild>
              <Link href={recordHref(appointment)}>
                <FileText className="size-4" />
                Prontuário
              </Link>
            </Button>
          )}
          {isActionable ? (
            <>
              {isEditable && (
                <Button variant="outline" onClick={() => onEdit?.(appointment)}>
                  <Pencil className="size-4" />
                  Editar
                </Button>
              )}
              <Button variant="outline" onClick={handleCheckIn} disabled={checkIn.isPending}>
                <PlayCircle className="size-4" />
                Iniciar atendimento
              </Button>
              <Button
                variant="ghost"
                className="text-danger-fg hover:text-danger-fg"
                onClick={() => setCancelling(true)}
              >
                <XCircle className="size-4" />
                Cancelar agendamento
              </Button>
            </>
          ) : (
            <Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button>
          )}
        </>
      }
    >
      <div className="flex items-center gap-2">
        <LuxStatusBadge status={appointment.status} />
        {isPast && <span className="text-caption">Somente leitura</span>}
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
        <div className="flex flex-col gap-2 rounded-md border border-danger-border bg-danger-bg p-3">
          <Label htmlFor="reason">Motivo do cancelamento *</Label>
          <Textarea
            id="reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Descreva o motivo..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setCancelling(false)}>Voltar</Button>
            <Button
              size="sm"
              className="bg-danger-fg hover:bg-danger-fg/90"
              disabled={reason.trim().length === 0 || cancel.isPending}
              onClick={handleCancel}
            >
              Confirmar cancelamento
            </Button>
          </div>
        </div>
      )}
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
