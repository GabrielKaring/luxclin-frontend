"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { formatDateTimeIn } from "@/shared/lib/datetime";
import { failureMessage, isAccessDenied, isUserRetryable } from "@/shared/lib/http-error";
import { cn } from "@/shared/lib/utils";
import { useCan } from "@/shared/providers/permissions-provider";
import type { Appointment } from "@/shared/types/appointment";
import { Button, LuxRefreshFailed, LuxRetryButton } from "@/shared/ui";
import { useUnfinishedAppointments } from "../hooks/useUnfinishedAppointments";
import { sessionHref } from "../lib/myDay";
import { UNFINISHED_PREVIEW, ownUnfinishedMessage, unfinishedCountLabel } from "../lib/unfinished";

type UnfinishedScope = "own" | "clinic";

const SCOPE_PERMISSION = {
  own: "medical-records.create",
  clinic: "medical-records.full-access",
} as const;

interface UnfinishedNoticeProps {
  scope: UnfinishedScope;
  timeZone?: string;
}

interface UnfinishedItemProps {
  appointment: Appointment;
  showsProfessional: boolean;
  timeZone?: string;
}

function UnfinishedItem({ appointment, showsProfessional, timeZone }: Readonly<UnfinishedItemProps>) {
  const details = [
    appointment.patient_name ?? "Paciente removido",
    appointment.procedure_name ?? "Procedimento removido",
    showsProfessional ? (appointment.professional_name ?? "Profissional removido") : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li>
      <Link
        href={sessionHref(appointment.id)}
        className="flex min-h-11 flex-col justify-center rounded-control px-2 py-1 text-sm text-warning-fg hover:bg-warning-border/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center sm:justify-start sm:gap-2"
      >
        <span className="lux-num shrink-0 font-semibold">
          {formatDateTimeIn(appointment.scheduled_at, timeZone)}
        </span>
        <span className="min-w-0 break-words underline underline-offset-2">{details}</span>
      </Link>
    </li>
  );
}

export function UnfinishedNotice({ scope, timeZone }: Readonly<UnfinishedNoticeProps>) {
  const allowed = useCan(SCOPE_PERMISSION[scope]);
  const { data, isError, isFetching, error, refetch } = useUnfinishedAppointments({
    enabled: allowed,
  });
  const [expanded, setExpanded] = useState(false);
  const titleId = useId();
  const listId = useId();

  if (!allowed || isAccessDenied(error)) return null;

  if (!data) {
    return (
      <LuxRefreshFailed
        failed={isError}
        message="Não foi possível verificar os atendimentos não finalizados."
        detail={failureMessage(error)}
        action={
          isUserRetryable(error) ? (
            <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
          ) : undefined
        }
      />
    );
  }

  if (data.total === 0 || data.appointments.length === 0) return null;

  const { appointments, total } = data;
  const canExpand = appointments.length > UNFINISHED_PREVIEW;
  const visible = expanded ? appointments : appointments.slice(0, UNFINISHED_PREVIEW);
  const beyondList = total - appointments.length;
  const showsBeyond = beyondList > 0 && (expanded || !canExpand);

  return (
    <section
      aria-labelledby={titleId}
      className="flex items-start gap-3 rounded-md border border-warning-border bg-warning-bg p-3 px-4"
    >
      <AlertTriangle aria-hidden className="size-[18px] text-warning-border mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p id={titleId} className="text-sm font-semibold text-warning-fg">
          {scope === "own" ? ownUnfinishedMessage(total) : unfinishedCountLabel(total)}
        </p>
        <ul id={listId} className="-mx-2 mt-1 flex flex-col">
          {visible.map((appointment) => (
            <UnfinishedItem
              key={appointment.id}
              appointment={appointment}
              showsProfessional={scope === "clinic"}
              timeZone={timeZone}
            />
          ))}
        </ul>
        {showsBeyond && <p className="mt-1 text-sm text-warning-fg/85">e mais {beyondList}</p>}
        {canExpand && (
          <Button
            type="button"
            variant="ghost"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded((open) => !open)}
            className="-ml-2 mt-1 h-11 px-2 text-warning-fg"
          >
            {expanded ? "Ver menos" : "Ver todos"}
            <ChevronDown aria-hidden className={cn(expanded && "rotate-180")} />
          </Button>
        )}
      </div>
    </section>
  );
}
