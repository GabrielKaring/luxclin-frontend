"use client";

import Link from "next/link";
import { History } from "lucide-react";
import { agendaAppointmentHref } from "@/shared/lib/appointments/links";
import { calendarDate, relativeTimeLabel } from "@/shared/lib/datetime";
import { isUserRetryable } from "@/shared/lib/http-error";
import { cn, formatDate } from "@/shared/lib/utils";
import type { AppointmentActivityEntry } from "@/shared/types/dashboard";
import {
  CARD_FRAME,
  LuxEmptyState,
  LuxLoadFailed,
  LuxRetryButton,
  LuxSkeleton,
} from "@/shared/ui";
import { useDashboardActivity } from "../hooks/useDashboardActivity";
import { useTickingNow } from "../hooks/useTickingNow";
import { activitySentence, UNNAMED_PROCEDURE } from "../lib/activity";
import { failureMessage, isForbidden } from "../lib/errors";

const ACTIVITY_LIMIT = 10;
const ROWS = [0, 1, 2, 3];
const TICK_IN_MS = 60_000;

interface ClinicActivityProps {
  timeZone?: string;
}

export function ClinicActivity({ timeZone }: Readonly<ClinicActivityProps>) {
  const now = useTickingNow(TICK_IN_MS);
  const { data, isPending, isFetching, isError, error, refetch } =
    useDashboardActivity(ACTIVITY_LIMIT);

  if (isForbidden(error)) return null;

  return (
    <section className={cn(CARD_FRAME, "space-y-3 p-5")}>
      <h2 className="text-h2">Atividade recente</h2>

      {isPending && (
        <output className="flex flex-col gap-2">
          <span className="sr-only">Carregando atividade</span>
          {ROWS.map((row) => (
            <LuxSkeleton key={row} className="h-14" />
          ))}
        </output>
      )}

      {!isPending && isError && !data && (
        <LuxLoadFailed
          title="Não foi possível carregar a atividade."
          message={failureMessage(error)}
          action={
            isUserRetryable(error) ? (
              <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
            ) : undefined
          }
        />
      )}

      {data && <ActivityList entries={data} now={now} timeZone={timeZone} />}
    </section>
  );
}

function ActivityList({
  entries,
  now,
  timeZone,
}: Readonly<{ entries: AppointmentActivityEntry[]; now: number; timeZone?: string }>) {
  if (entries.length === 0) {
    return (
      <LuxEmptyState
        icon={<History className="size-6" />}
        title="Nenhuma movimentação na agenda nos últimos 7 dias."
      />
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-neutral-100">
      {entries.map((entry) => {
        const { appointment } = entry;
        const appointmentDate = formatDate(calendarDate(appointment.starts_at, timeZone));

        return (
          <li key={entry.id}>
            <Link
              href={agendaAppointmentHref(appointment.id, appointment.starts_at, timeZone)}
              className="flex items-start justify-between gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-neutral-50"
            >
              <span className="min-w-0">
                <span className="block text-sm">
                  {activitySentence(entry)} · {appointmentDate}
                </span>
                <span className="block text-xs text-neutral-600">
                  {appointment.procedure_name ?? UNNAMED_PROCEDURE}
                </span>
              </span>
              <time
                dateTime={entry.occurred_at}
                className="shrink-0 text-xs whitespace-nowrap text-neutral-600"
              >
                {relativeTimeLabel(entry.occurred_at, now)}
              </time>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
