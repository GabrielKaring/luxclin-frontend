"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { formatTime } from "@/shared/lib/datetime";
import { cn } from "@/shared/lib/utils";
import type { Appointment } from "@/shared/types/appointment";
import { Button, LuxAppointmentCard, LuxBadge } from "@/shared/ui";
import { type MyDayGroup, groupMyDay, isLate } from "../lib/myDay";

export type MyDayActionFor = (appointment: Appointment) => React.ReactNode;

interface MyDayGroupsProps {
  appointments: Appointment[];
  now: number;
  timeZone?: string;
  actionFor: MyDayActionFor;
}

function endLabel(appointment: Appointment, timeZone?: string): string {
  if (appointment.ends_at) return `até ${formatTime(appointment.ends_at, timeZone)}`;

  return `${appointment.duration_minutes}min`;
}

function CardList({ appointments, now, timeZone, actionFor }: Readonly<MyDayGroupsProps>) {
  return (
    <div className="flex flex-col gap-2">
      {appointments.map((appointment) => (
        <LuxAppointmentCard
          key={appointment.id}
          time={formatTime(appointment.scheduled_at, timeZone)}
          duration={endLabel(appointment, timeZone)}
          patient={appointment.patient_name ?? "Paciente removido"}
          service={appointment.procedure_name ?? "Procedimento removido"}
          room={appointment.room_name}
          status={appointment.status}
          flag={
            isLate(appointment, now) ? <LuxBadge variant="warning">Atrasado</LuxBadge> : undefined
          }
          action={actionFor(appointment)}
        />
      ))}
    </div>
  );
}

interface CollapsedGroupProps {
  group: MyDayGroup;
  now: number;
  timeZone?: string;
  actionFor: MyDayActionFor;
}

function CollapsedGroup({ group, now, timeZone, actionFor }: Readonly<CollapsedGroupProps>) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();

  return (
    <section>
      <h2>
        <Button
          variant="ghost"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          onClick={() => setExpanded((open) => !open)}
          className="-ml-2 h-11 px-2 text-caption"
        >
          {group.title} ({group.appointments.length})
          <ChevronDown aria-hidden className={cn(expanded && "rotate-180")} />
        </Button>
      </h2>
      {expanded && (
        <div id={listId} className="mt-1">
          <CardList
            appointments={group.appointments}
            now={now}
            timeZone={timeZone}
            actionFor={actionFor}
          />
        </div>
      )}
    </section>
  );
}

export function MyDayGroups({ appointments, now, timeZone, actionFor }: Readonly<MyDayGroupsProps>) {
  return (
    <div className="flex flex-col gap-6">
      {groupMyDay(appointments).map((group) =>
        group.key === "missed" ? (
          <CollapsedGroup
            key={group.key}
            group={group}
            now={now}
            timeZone={timeZone}
            actionFor={actionFor}
          />
        ) : (
          <section key={group.key}>
            <h2 className="text-caption mb-2">{group.title}</h2>
            <CardList
              appointments={group.appointments}
              now={now}
              timeZone={timeZone}
              actionFor={actionFor}
            />
          </section>
        ),
      )}
    </div>
  );
}
