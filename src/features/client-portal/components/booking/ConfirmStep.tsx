"use client";

import { AlertTriangle, CalendarDays, Clock, User } from "lucide-react";
import { Button } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import type { PortalProcedure, PortalSlot } from "@/shared/types/portalBooking";
import {
  formatWhenAtClinic,
  formatDuration,
  formatPrice,
} from "../../lib/format";

import { useProcedureHistory } from "../../hooks/useProcedureHistory";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { RepeatNotice } from "./RepeatNotice";

interface ConfirmStepProps {
  procedure: PortalProcedure;
  slot: PortalSlot;
  error: string | null;
  pending: boolean;
  onConfirm: () => void;
}

function Row({
  icon,
  label,
  value,
  truncate = false,
}: Readonly<{ icon: React.ReactNode; label: string; value: string; truncate?: boolean }>) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <dt className="sr-only">{label}</dt>
      <dd className={cn("min-w-0", truncate && "truncate")}>{value}</dd>
    </div>
  );
}

export function ConfirmStep({
  procedure,
  slot,
  error,
  pending,
  onConfirm,
}: Readonly<ConfirmStepProps>) {
  const duration = formatDuration(procedure.duration_minutes);
  const history = useProcedureHistory(procedure.id);
  const timeZone = useClinicTimezone();

  return (
    <div className="space-y-4">
      <article className="rounded-lg border border-neutral-200 bg-white p-4 shadow-sm">
        <h2 className="text-h2">{procedure.name}</h2>

        <dl className="text-body-sm mt-3 space-y-2 text-neutral-600">
          <Row
            icon={<CalendarDays className="size-4 shrink-0 text-neutral-400" />}
            label="Data"
            value={formatWhenAtClinic(slot.starts_at, timeZone)}
          />
          {duration && (
            <Row
              icon={<Clock className="size-4 shrink-0 text-neutral-400" />}
              label="Duração"
              value={duration}
            />
          )}
          <Row
            icon={<User className="size-4 shrink-0 text-neutral-400" />}
            label="Profissional"
            value={slot.professional.name}
            truncate
          />
        </dl>

        <p className="lux-num text-h2 mt-4">{formatPrice(procedure.price)}</p>
      </article>

      <RepeatNotice procedureName={procedure.name} history={history} />

      {error && (
        <p
          role="alert"
          className="text-body-sm flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <Button className="w-full" disabled={pending} onClick={onConfirm}>
        {pending ? "Confirmando…" : "Confirmar agendamento"}
      </Button>
    </div>
  );
}
