"use client";

import { CalendarOff } from "lucide-react";
import { Button, Input, Label, LuxEmptyState, LuxLoadFailed } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import type { PortalSlot } from "@/shared/types/portalBooking";
import { usePortalAvailability } from "../../hooks/usePortalBooking";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { formatAppointmentTime } from "../../lib/format";

interface SlotStepProps {
  procedureId: string;
  date: string;
  minDate: string;
  onDateChange: (date: string) => void;
  onSelect: (slot: PortalSlot) => void;
}

function SlotGrid({
  procedureId,
  date,
  onSelect,
}: Readonly<Omit<SlotStepProps, "onDateChange" | "minDate">>) {
  const { data, isLoading, isError, refetch, isFetching } = usePortalAvailability(
    procedureId,
    date
  );
  const timeZone = useClinicTimezone();

  if (isLoading) {
    return <div className="h-24 animate-pulse rounded-lg border border-neutral-200 bg-white shadow-sm" />;
  }

  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar os horários"
        message="Verifique a conexão e tente de novo."
        action={
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}>
            {isFetching ? "Carregando…" : "Tentar novamente"}
          </Button>
        }
      />
    );
  }

  const slots = data ?? [];

  if (slots.length === 0) {
    return (
      <LuxEmptyState
        icon={<CalendarOff className="size-6" />}
        title="Nenhum horário livre neste dia"
        message="Escolha outra data para ver os horários disponíveis."
      />
    );
  }

  return (
    <ul
      aria-label="Horários disponíveis"
      aria-busy={isFetching}
      className={cn("grid grid-cols-3 gap-2 sm:grid-cols-4", isFetching && "opacity-60")}
    >
      {slots.map((slot) => (
        <li key={slot.starts_at}>
          <button
            type="button"
            disabled={isFetching}
            aria-label={`${formatAppointmentTime(slot.starts_at, timeZone)} com ${slot.professional.name}`}
            onClick={() => onSelect(slot)}
            className={cn(
              "lux-num w-full rounded-md border border-neutral-200 bg-white py-3 font-semibold",
              "transition-colors hover:border-primary-600 hover:bg-primary-50 hover:text-primary-800",
              "disabled:pointer-events-none"
            )}
          >
            {formatAppointmentTime(slot.starts_at, timeZone)}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function SlotStep({
  procedureId,
  date,
  minDate,
  onDateChange,
  onSelect,
}: Readonly<SlotStepProps>) {
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="booking-date">Data</Label>
        <Input
          id="booking-date"
          type="date"
          value={date}
          min={minDate}
          onChange={(event) => onDateChange(event.target.value)}
          className="mt-1"
        />
      </div>

      <SlotGrid procedureId={procedureId} date={date} onSelect={onSelect} />
    </div>
  );
}
