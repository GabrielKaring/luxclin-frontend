import { Ban, Check, CheckCheck, Clock, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Appointment } from "@/shared/types/appointment";

export type AppointmentStatus = Appointment["status"];

interface StatusToneEntry {
  label: string;
  icon: LucideIcon | null;
  fill: string;
  text: string;
  frame: string;
  name?: string;
}

export interface AppointmentStatusTone extends StatusToneEntry {
  surface: string;
}

const appointmentStatusTones: Record<AppointmentStatus, StatusToneEntry> = {
  scheduled: {
    label: "Pendente",
    icon: Clock,
    fill: "bg-status-scheduled-bg",
    text: "text-status-scheduled-fg",
    frame: "border-l-3 border-l-status-scheduled-fg",
  },
  confirmed: {
    label: "Confirmado",
    icon: Check,
    fill: "bg-status-confirmed-bg",
    text: "text-status-confirmed-fg",
    frame: "border-l-3 border-l-status-confirmed-fg",
  },
  in_progress: {
    label: "Em atendimento",
    icon: null,
    fill: "bg-status-in-progress-bg",
    text: "text-status-in-progress-fg",
    frame: "border-2 border-l-3 border-brand",
  },
  completed: {
    label: "Concluído",
    icon: CheckCheck,
    fill: "bg-status-completed-bg",
    text: "text-status-completed-fg",
    frame: "border-l-3 border-l-status-completed-fg",
  },
  cancelled: {
    label: "Cancelado",
    icon: Ban,
    fill: "bg-status-cancelled-bg lux-hatch",
    text: "text-status-cancelled-fg",
    frame: "border-l-3 border-l-status-cancelled-fg",
    name: "line-through",
  },
  no_show: {
    label: "Falta",
    icon: TriangleAlert,
    fill: "bg-status-no-show-bg",
    text: "text-status-no-show-fg",
    frame: "border-l-3 border-l-status-no-show-fg",
  },
};

export function appointmentStatusTone(status: AppointmentStatus): AppointmentStatusTone {
  const entry = appointmentStatusTones[status] ?? appointmentStatusTones.scheduled;
  return { ...entry, surface: `${entry.fill} ${entry.text}` };
}
