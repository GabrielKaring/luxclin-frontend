import { Clock, DoorOpen, Stethoscope } from "lucide-react";
import { formatTime, safeTimeZone } from "@/shared/lib/datetime";
import type { Appointment } from "@/shared/types/appointment";
import { LuxStatusBadge } from "@/shared/ui";

interface SessionHeaderProps {
  appointment: Appointment;
  timeZone?: string;
  action?: React.ReactNode;
}

function timeRange(appointment: Appointment, timeZone?: string): string {
  const day = new Date(appointment.scheduled_at).toLocaleDateString("pt-BR", {
    timeZone: safeTimeZone(timeZone),
  });
  const start = formatTime(appointment.scheduled_at, timeZone);
  if (!appointment.ends_at) return `${day}, ${start}`;

  return `${day}, ${start} às ${formatTime(appointment.ends_at, timeZone)}`;
}

interface HeaderDetailProps {
  icon: React.ReactNode;
  label: string;
  value?: string;
}

function HeaderDetail({ icon, label, value }: Readonly<HeaderDetailProps>) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span aria-hidden className="mt-0.5 text-ink-muted [&_svg]:size-icon-sm">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-ink-muted">{label}</dt>
        <dd className="text-body-sm font-medium break-words">{value || "Não informado"}</dd>
      </div>
    </div>
  );
}

export function SessionHeader({ appointment, timeZone, action }: Readonly<SessionHeaderProps>) {
  return (
    <header className="rounded-panel bg-ink p-5 text-ink-text shadow-raised sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Atendimento</p>
          <h1 className="text-h1 break-words">{appointment.patient_name || "Paciente"}</h1>
        </div>
        <LuxStatusBadge status={appointment.status} />
      </div>

      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        <HeaderDetail icon={<Stethoscope />} label="Procedimento" value={appointment.procedure_name} />
        <HeaderDetail icon={<DoorOpen />} label="Sala" value={appointment.room_name} />
        <HeaderDetail icon={<Clock />} label="Horário" value={timeRange(appointment, timeZone)} />
      </dl>

      {action && <div className="mt-6">{action}</div>}
    </header>
  );
}
