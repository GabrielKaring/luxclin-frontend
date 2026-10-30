"use client";

import { useState, type KeyboardEvent, type Ref } from "react";
import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { Button, Input, Label, LuxRetryButton, LuxSkeleton } from "@/shared/ui";
import { formatTime } from "@/shared/lib/datetime";
import { cn } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

interface TimeSlotFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  error?: string;
  slots?: string[];
  isLoading: boolean;
  isError: boolean;
  isFetching?: boolean;
  enabled: boolean;
  onRetry: () => void;
}

const SLOT_GRID = "grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2";
const SKELETON_SLOTS = 8;
const HINT = "text-body-sm text-neutral-600";

function focusNeighbor(event: KeyboardEvent<HTMLButtonElement>) {
  const grid = event.currentTarget.parentElement;
  if (!grid) return;

  const buttons = [...grid.querySelectorAll<HTMLButtonElement>("button")];
  const current = buttons.indexOf(event.currentTarget);
  if (current < 0) return;

  const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length || 1;
  const steps: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowDown: columns,
    ArrowUp: -columns,
    Home: -buttons.length,
    End: buttons.length,
  };
  const step = steps[event.key];
  if (step === undefined) return;

  event.preventDefault();
  const next = Math.min(Math.max(current + step, 0), buttons.length - 1);
  buttons[next].focus();
}

interface TimeSlotGridProps {
  times: string[];
  value: string;
  onSelect: (time: string) => void;
  fieldRef: Ref<HTMLButtonElement>;
  describedBy?: string;
}

function TimeSlotGrid({ times, value, onSelect, fieldRef, describedBy }: Readonly<TimeSlotGridProps>) {
  const [focusedTime, setFocusedTime] = useState<string>();
  const selected = times.indexOf(value);
  const focused = focusedTime === undefined ? -1 : times.indexOf(focusedTime);
  const tabbable = focused >= 0 ? focused : Math.max(selected, 0);

  return (
    <fieldset
      aria-labelledby="time-label"
      aria-describedby={describedBy}
      className={cn(SLOT_GRID, "m-0 min-w-0 border-0 p-0")}
    >
      {times.map((time, index) => (
        <Button
          key={time}
          ref={index === tabbable ? fieldRef : undefined}
          type="button"
          size="sm"
          variant={index === selected ? "default" : "outline"}
          aria-pressed={index === selected}
          tabIndex={index === tabbable ? 0 : -1}
          onFocus={() => setFocusedTime(time)}
          onClick={() => onSelect(time)}
          onKeyDown={focusNeighbor}
          className="px-2 tabular-nums"
        >
          {time}
        </Button>
      ))}
    </fieldset>
  );
}

function SlotsLoading() {
  return (
    <output className={cn(SLOT_GRID, "block")}>
      <span className="sr-only">Carregando horários</span>
      {Array.from({ length: SKELETON_SLOTS }, (_, index) => (
        <LuxSkeleton key={index} className="h-9 pointer-coarse:h-11" />
      ))}
    </output>
  );
}

export function TimeSlotField<T extends FieldValues>({
  control,
  name,
  error,
  slots,
  isLoading,
  isError,
  isFetching,
  enabled,
  onRetry,
}: Readonly<TimeSlotFieldProps<T>>) {
  const timeZone = useClinicTimezone();
  const times = (slots ?? []).map((iso) => formatTime(iso, timeZone));
  const errorId = error ? "time-error" : undefined;
  const showsGrid = enabled && !isError && !isLoading && times.length > 0;

  return (
    <div className="flex flex-col gap-1.5">
      <Label id="time-label" htmlFor={enabled && isError ? "time" : undefined}>
        Horário *
      </Label>

      {!enabled && (
        <p className={HINT}>Escolha procedimento, profissional e data para ver os horários livres.</p>
      )}

      {enabled && isLoading && <SlotsLoading />}

      {enabled && isError && (
        <div className="flex flex-wrap items-center gap-2">
          <p className={cn(HINT, "basis-full")}>Não foi possível carregar os horários.</p>
          <LuxRetryButton size="sm" onRetry={onRetry} isFetching={isFetching} />
        </div>
      )}

      {enabled && !isError && !isLoading && times.length === 0 && (
        <div>
          <p className={HINT}>Nenhum horário livre neste dia.</p>
          <p className={HINT}>Escolha outra data para ver outros horários.</p>
        </div>
      )}

      {((enabled && isError) || showsGrid) && (
        <Controller
          control={control}
          name={name}
          render={({ field }) =>
            showsGrid ? (
              <TimeSlotGrid
                times={times}
                value={field.value ?? ""}
                onSelect={field.onChange}
                fieldRef={field.ref}
                describedBy={errorId}
              />
            ) : (
              <Input
                id="time"
                ref={field.ref}
                type="time"
                value={field.value ?? ""}
                onChange={field.onChange}
                aria-describedby={errorId}
              />
            )
          }
        />
      )}

      {error && (
        <p id="time-error" className="text-body-sm text-danger-fg">
          {error}
        </p>
      )}
    </div>
  );
}
