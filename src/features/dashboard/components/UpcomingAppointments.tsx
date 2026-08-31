import { CalendarCheck } from "lucide-react";
import { calendarDate, formatTime, shiftCalendarDate } from "@/shared/lib/datetime";
import { formatDate } from "@/shared/lib/utils";
import type { UpcomingAppointment } from "@/shared/types/dashboard";
import { LuxAppointmentCard, LuxEmptyState } from "@/shared/ui";
import { durationLabel } from "../lib/datetime";

interface DayGroup {
  date: string;
  appointments: UpcomingAppointment[];
}

function groupByDay(appointments: UpcomingAppointment[], timeZone?: string): DayGroup[] {
  const groups = new Map<string, UpcomingAppointment[]>();

  for (const appointment of appointments) {
    const date = calendarDate(appointment.starts_at, timeZone);
    const group = groups.get(date);

    if (group) group.push(appointment);
    else groups.set(date, [appointment]);
  }

  return [...groups]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, group]) => ({
      date,
      appointments: [...group].sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
    }));
}

function dayLabel(date: string, today: string): string {
  if (date === today) return "Hoje";
  if (date === shiftCalendarDate(today, 1)) return "Amanhã";

  return formatDate(date);
}

interface UpcomingAppointmentsProps {
  appointments: UpcomingAppointment[];
  today: string;
  timeZone?: string;
}

export function UpcomingAppointments({
  appointments,
  today,
  timeZone,
}: Readonly<UpcomingAppointmentsProps>) {
  return (
    <section className="mt-6">
      <h2 className="text-h2 mb-3">Próximos atendimentos</h2>

      {appointments.length === 0 ? (
        <LuxEmptyState
          icon={<CalendarCheck className="size-6" />}
          title="Nenhum atendimento em aberto"
          message="Assim que um agendamento seu for criado ou confirmado, ele aparece aqui."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {groupByDay(appointments, timeZone).map((group) => (
            <div key={group.date} className="flex flex-col gap-2">
              <h3 className="text-caption">{dayLabel(group.date, today)}</h3>
              {group.appointments.map((appointment) => (
                <LuxAppointmentCard
                  key={appointment.id}
                  time={formatTime(appointment.starts_at, timeZone)}
                  duration={durationLabel(appointment.starts_at, appointment.ends_at)}
                  patient={appointment.client_name ?? "Paciente removido"}
                  service={appointment.procedure_name ?? "Procedimento removido"}
                  status={appointment.status}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
