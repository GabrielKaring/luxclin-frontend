"use client";

import Link from "next/link";
import { ArrowRight, FileText, Play } from "lucide-react";
import { Button } from "@/shared/ui";
import type { StartAttendance } from "../hooks/useStartAttendance";
import { type MyDayActionKind, sessionHref } from "../lib/myDay";

const SESSION_LINKS = {
  continue: { label: "Continuar atendimento", icon: ArrowRight },
  record: { label: "Ver registro", icon: FileText },
} as const;

interface MyDayActionProps {
  kind: MyDayActionKind;
  appointmentId: string;
  attendance: StartAttendance;
  hero?: boolean;
}

export function MyDayAction({ kind, appointmentId, attendance, hero = false }: Readonly<MyDayActionProps>) {
  const buttonProps = hero
    ? ({ size: "lg", className: "w-full" } as const)
    : ({ variant: "outline", className: "max-sm:size-11 max-sm:px-0" } as const);
  const labelClass = hero ? undefined : "max-sm:sr-only";

  if (kind === "start") {
    const starting = attendance.startingId === appointmentId;

    return (
      <Button
        type="button"
        {...buttonProps}
        disabled={attendance.startingId !== null}
        onClick={() => attendance.start(appointmentId)}
      >
        <Play aria-hidden />
        <span className={labelClass}>{starting ? "Iniciando atendimento…" : "Iniciar atendimento"}</span>
      </Button>
    );
  }

  const { label, icon: Icon } = SESSION_LINKS[kind];

  return (
    <Button {...buttonProps} asChild>
      <Link href={sessionHref(appointmentId)}>
        <Icon aria-hidden />
        <span className={labelClass}>{label}</span>
      </Link>
    </Button>
  );
}
