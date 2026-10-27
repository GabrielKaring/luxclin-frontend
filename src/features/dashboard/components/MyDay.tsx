"use client";

import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { useAgenda } from "@/shared/hooks/useAgenda";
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
import { useTickingNow } from "../hooks/useTickingNow";
import { attendancesLabel } from "../lib/header";
import { MyDayGroups } from "./MyDayGroups";
import { MyDayHeader } from "./MyDayHeader";
import { MyDayMonth } from "./MyDayMonth";

const REFRESH_IN_MS = 60_000;
const SKELETON_ROWS = [0, 1, 2];

interface MyDayProps {
  greeting: string;
  today: string;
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

export function MyDay({ greeting, today, timeZone }: Readonly<MyDayProps>) {
  const now = useTickingNow(REFRESH_IN_MS);
  const { data, isPending, isFetching, isError, error, refetch } = useAgenda(
    calendarDate(now, timeZone),
    undefined,
    undefined,
    undefined,
    { refetchInterval: REFRESH_IN_MS, refetchOnWindowFocus: "always" },
  );

  const header = (subtitle: string) => <MyDayHeader greeting={greeting} subtitle={subtitle} />;

  if (isPending) {
    return (
      <div>
        {header(today)}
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
        {header(today)}
        <AccessRestrictionNotice restriction={restriction} />
      </div>
    );
  }

  if (isForbidden(error)) {
    return (
      <div>
        {header(today)}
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
        {header(today)}
        <LuxLoadFailed
          title="Não foi possível carregar o seu dia"
          message={failureMessage(error)}
          action={retry}
        />
      </div>
    );
  }

  return (
    <div>
      {header(`${today} · ${attendancesLabel(data.length)}`)}

      <div className="space-y-6">
        <LuxRefreshFailed
          failed={isError}
          message="Não foi possível atualizar o seu dia. Você está vendo os últimos dados carregados."
          detail={failureMessage(error)}
          action={retry}
        />
        {data.length === 0 ? (
          <EmptyDay />
        ) : (
          <MyDayGroups appointments={data} now={now} timeZone={timeZone} />
        )}
        <MyDayMonth />
      </div>
    </div>
  );
}
