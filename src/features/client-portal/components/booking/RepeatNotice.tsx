"use client";

import { CalendarCheck, Info } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { ProcedureHistory } from "../../hooks/useProcedureHistory";
import { useClinicTimezone } from "../../hooks/useClinicTimezone";
import { formatAppointmentDate, formatAppointmentTime, formatFullDate } from "../../lib/format";

interface RepeatNoticeProps {
  procedureName: string;
  history: ProcedureHistory;
}


export function RepeatNotice({ procedureName, history }: Readonly<RepeatNoticeProps>) {
  const { alreadyBooked, lastCompleted } = history;
  const timeZone = useClinicTimezone();

  return (
    <output
      className={cn(
        "block",
        (alreadyBooked || lastCompleted) &&
          "space-y-2 rounded-md border border-neutral-200 bg-white p-3"
      )}
    >
      {alreadyBooked && (
        <span className="text-body-sm flex items-start gap-2 text-warning-fg">
          <CalendarCheck className="mt-0.5 size-4 shrink-0" />
          <span>
            Você já tem um agendamento de {procedureName} em{" "}
            {formatAppointmentDate(alreadyBooked.starts_at, timeZone)} às{" "}
            {formatAppointmentTime(alreadyBooked.starts_at, timeZone)}.
          </span>
        </span>
      )}

      {lastCompleted && (
        <span className="text-body-sm flex items-start gap-2 text-neutral-600">
          <Info className="mt-0.5 size-4 shrink-0 text-neutral-400" />
          <span>
            Seu último atendimento de {procedureName} foi em{" "}
            {formatFullDate(lastCompleted.starts_at, timeZone)}.
          </span>
        </span>
      )}
    </output>
  );
}
