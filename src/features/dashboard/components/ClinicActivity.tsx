"use client";

import Link from "next/link";
import { Settings, UsersRound } from "lucide-react";
import { agendaAppointmentHref } from "@/shared/lib/appointments/links";
import { calendarDate, relativeTimeLabel } from "@/shared/lib/datetime";
import { failureMessage, isAccessDenied, isUserRetryable } from "@/shared/lib/http-error";
import { cn, formatDate } from "@/shared/lib/utils";
import { useCan } from "@/shared/providers/permissions-provider";
import type { ActivityActor, AppointmentActivityEntry } from "@/shared/types/dashboard";
import {
  avatarColor,
  CARD_FRAME,
  LuxAvatar,
  LuxEmptyState,
  LuxIconTile,
  LuxLoadFailed,
  LuxRetryButton,
  LuxSkeleton,
} from "@/shared/ui";
import { useDashboardActivity } from "../hooks/useDashboardActivity";
import { useTickingNow } from "../hooks/useTickingNow";
import { activitySentence, actorMark, REMOVED_PROCEDURE } from "../lib/activity";

const ACTIVITY_LIMIT = 10;
const ROWS = [0, 1, 2, 3];
const TICK_IN_MS = 60_000;
const ENTRY_LAYOUT = "flex items-start gap-3 rounded-md px-2 py-2.5";
const MARK_SIZE = "size-9";

interface ClinicActivityProps {
  timeZone?: string;
}

export function ClinicActivity({ timeZone }: Readonly<ClinicActivityProps>) {
  const now = useTickingNow(TICK_IN_MS);
  const { data, isPending, isFetching, isError, error, refetch } =
    useDashboardActivity(ACTIVITY_LIMIT);

  if (isAccessDenied(error)) return null;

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
  const linksToAgenda = useCan("appointments.view-all");

  if (entries.length === 0) {
    return (
      <LuxEmptyState
        variant="all-clear"
        title="Agenda sem movimentação nos últimos 7 dias"
        message="Agendamentos, confirmações e remarcações aparecem aqui assim que acontecerem."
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
            <ActivityEntryFrame
              href={
                linksToAgenda
                  ? agendaAppointmentHref(appointment.id, appointment.starts_at, timeZone)
                  : undefined
              }
            >
              <ActorMark actor={entry.actor} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm">
                  {activitySentence(entry)} · {appointmentDate}
                </span>
                <span className="block text-xs text-neutral-600">
                  {appointment.procedure_name ?? REMOVED_PROCEDURE}
                </span>
              </span>
              <time
                dateTime={entry.occurred_at}
                className="shrink-0 text-xs whitespace-nowrap text-neutral-600"
              >
                {relativeTimeLabel(entry.occurred_at, now)}
              </time>
            </ActivityEntryFrame>
          </li>
        );
      })}
    </ul>
  );
}

function ActorMark({ actor }: Readonly<{ actor: ActivityActor }>) {
  const mark = actorMark(actor);

  if (mark.kind === "system") {
    return <LuxIconTile icon={<Settings />} tone="accent" className={MARK_SIZE} />;
  }

  if (mark.kind === "team") return <LuxIconTile icon={<UsersRound />} className={MARK_SIZE} />;

  return (
    <span aria-hidden className="shrink-0">
      <LuxAvatar name={mark.name} color={avatarColor(mark.name)} />
    </span>
  );
}

function ActivityEntryFrame({
  href,
  children,
}: Readonly<{ href?: string; children: React.ReactNode }>) {
  if (!href) return <div className={ENTRY_LAYOUT}>{children}</div>;

  return (
    <Link href={href} className={cn(ENTRY_LAYOUT, "transition-colors hover:bg-neutral-50")}>
      {children}
    </Link>
  );
}
