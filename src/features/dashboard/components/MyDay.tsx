"use client";

import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { useAgenda } from "@/shared/hooks/useAgenda";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { calendarDate } from "@/shared/lib/datetime";
import {
  accessRestriction,
  failureMessage,
  isForbidden,
  isUserRetryable,
} from "@/shared/lib/http-error";
import {
  AccessRestrictionNotice,
  Button,
  LuxAccessDenied,
  LuxEmptyState,
  LuxLoadFailed,
  LuxRefreshFailed,
  LuxRetryButton,
  LuxSkeleton,
} from "@/shared/ui";
import { useCan } from "@/shared/providers/permissions-provider";
import type { Appointment } from "@/shared/types/appointment";
import { useProfessionalDashboard } from "../hooks/useProfessionalDashboard";
import { useStartAttendance } from "../hooks/useStartAttendance";
import { useTickingNow } from "../hooks/useTickingNow";
import { attendancesLabel, todayLabel } from "../lib/header";
import { actionKind, pickHero } from "../lib/myDay";
import { MyDayAction } from "./MyDayAction";
import { MyDayAllClear } from "./MyDayAllClear";
import { MyDayCommission, MyDayCommissionSkeleton } from "./MyDayCommission";
import { MyDayGroups } from "./MyDayGroups";
import { MyDayHeader } from "./MyDayHeader";
import { MyDayHero } from "./MyDayHero";
import { MyDayMonth } from "./MyDayMonth";
import { UnfinishedNotice } from "./UnfinishedNotice";

const REFRESH_IN_MS = 60_000;
const SKELETON_ROWS = [0, 1, 2];

interface MyDayProps {
  greeting: string;
  today: string;
  professionalId: string;
  timeZone?: string;
}

function EmptyDay() {
  return (
    <LuxEmptyState
      icon={<CalendarCheck className="size-6" />}
      title="Nenhum atendimento seu hoje."
      action={
        <Button variant="outline" asChild>
          <Link href="/appointments">Ver minha agenda</Link>
        </Button>
      }
    />
  );
}

export function MyDay({ greeting, today, professionalId, timeZone }: Readonly<MyDayProps>) {
  const now = useTickingNow(REFRESH_IN_MS);
  const hydrated = useHydrated();
  const dateLabel = hydrated ? todayLabel(timeZone, now) : today;
  const { data, isPending, isFetching, isError, error, refetch } = useAgenda(
    calendarDate(now, timeZone),
    professionalId,
    undefined,
    undefined,
    { refetchInterval: REFRESH_IN_MS, refetchOnWindowFocus: "always" },
  );
  const permissions = {
    checkIn: useCan("appointments.check-in"),
    openRecord: useCan("medical-records.view"),
  };
  const attendance = useStartAttendance(() => void refetch(), permissions.openRecord);
  const professional = useProfessionalDashboard();
  const commission = professional.data?.today.commission_amount ?? null;

  const actionFor = (appointment: Appointment, hero = false) => {
    const kind = actionKind(appointment, permissions);

    return kind ? (
      <MyDayAction kind={kind} appointmentId={appointment.id} attendance={attendance} hero={hero} />
    ) : undefined;
  };

  const header = (subtitle: string) => <MyDayHeader greeting={greeting} subtitle={subtitle} />;

  if (isPending) {
    return (
      <div>
        {header(dateLabel)}
        <output className="flex flex-col gap-2">
          <span className="sr-only">Carregando o seu dia</span>
          {SKELETON_ROWS.map((row) => (
            <LuxSkeleton key={row} className="h-18.5" />
          ))}
        </output>
      </div>
    );
  }

  const restriction = accessRestriction(error);

  if (restriction) {
    return (
      <div>
        {header(dateLabel)}
        <AccessRestrictionNotice restriction={restriction} />
      </div>
    );
  }

  if (isForbidden(error)) {
    return (
      <div>
        {header(dateLabel)}
        <LuxAccessDenied />
      </div>
    );
  }

  const retry = isUserRetryable(error) ? (
    <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
  ) : undefined;

  if (!data) {
    return (
      <div>
        {header(dateLabel)}
        <LuxLoadFailed
          title="Não foi possível carregar o seu dia"
          message={failureMessage(error)}
          action={retry}
        />
      </div>
    );
  }

  const hero = pickHero(data);
  const completed = data.filter((appointment) => appointment.status === "completed").length;
  const allClear = completed > 0 && hero === null;

  return (
    <div>
      {header(`${dateLabel} · ${attendancesLabel(data.length)}`)}

      <div className="space-y-6">
        <UnfinishedNotice scope="own" timeZone={timeZone} />
        <LuxRefreshFailed
          failed={isError}
          message="Não foi possível atualizar o seu dia. Você está vendo os últimos dados carregados."
          detail={failureMessage(error)}
          action={retry}
        />
        {hero && (
          <MyDayHero pick={hero} action={actionFor(hero.appointment, true)} timeZone={timeZone} />
        )}
        {allClear && <MyDayAllClear completed={completed} commission={commission} />}
        {data.length === 0 ? (
          <EmptyDay />
        ) : (
          <MyDayGroups appointments={data} now={now} timeZone={timeZone} actionFor={actionFor} />
        )}
        {!allClear && professional.isPending && <MyDayCommissionSkeleton />}
        {!allClear && commission !== null && <MyDayCommission amount={commission} />}
        <MyDayMonth />
      </div>
    </div>
  );
}
