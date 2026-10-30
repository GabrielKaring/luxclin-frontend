"use client";

import * as React from "react";
import { DayPicker, type DayButtonProps } from "react-day-picker";
import { ptBR } from "react-day-picker/locale/pt-BR";
import { cn } from "@/shared/lib/utils";
import { buttonVariants } from "./button";

export interface LuxCalendarProps {
  selected?: Date;
  today?: Date;
  minDate?: Date;
  onSelect: (date: Date) => void;
}

const FOCUS_TARGET = '[role="gridcell"] button[tabindex="0"]';

const NAV_BUTTON = cn(
  buttonVariants({ variant: "ghost", size: "icon" }),
  "absolute top-0 size-10 pointer-coarse:size-11 aria-disabled:pointer-events-none aria-disabled:opacity-50",
);

function CalendarDayButton({ day, modifiers, className, ...props }: Readonly<DayButtonProps>) {
  const ref = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (modifiers.focused) ref.current?.focus();
  }, [modifiers.focused]);

  return (
    <button
      ref={ref}
      data-day={day.isoDate}
      className={cn(
        "lux-num flex size-10 items-center justify-center rounded-control text-body-sm pointer-coarse:size-11",
        "transition-colors duration-(--dur-fast) hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        modifiers.today && "font-semibold text-brand ring-1 ring-inset ring-brand",
        modifiers.selected && "bg-action text-action-foreground ring-0 hover:bg-action/90",
        modifiers.outside && "text-muted-foreground",
        modifiers.disabled && "pointer-events-none text-muted-foreground opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export function LuxCalendar({ selected, today, minDate, onSelect }: Readonly<LuxCalendarProps>) {
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const frame = requestAnimationFrame(() => {
      rootRef.current?.querySelector<HTMLButtonElement>(FOCUS_TARGET)?.focus({ preventScroll: true });
    });

    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={rootRef}>
      <DayPicker
        mode="single"
        locale={ptBR}
        weekStartsOn={0}
        navLayout="around"
        showOutsideDays
        selected={selected}
        defaultMonth={selected ?? today}
        today={today}
        startMonth={minDate}
        disabled={minDate ? { before: minDate } : undefined}
        onSelect={(date) => date && onSelect(date)}
        components={{ DayButton: CalendarDayButton }}
        classNames={{
          root: "relative",
          months: "relative",
          month: "relative flex flex-col gap-2",
          month_caption: "flex h-10 items-center justify-center pointer-coarse:h-11",
          caption_label: "text-body-sm font-medium capitalize",
          button_previous: cn(NAV_BUTTON, "left-0"),
          button_next: cn(NAV_BUTTON, "right-0"),
          chevron: "size-4 fill-current",
          month_grid: "border-collapse",
          weekdays: "flex",
          weekday:
            "flex h-8 w-10 items-center justify-center text-caption font-medium capitalize pointer-coarse:w-11",
          week: "flex",
          day: "p-0",
        }}
      />
    </div>
  );
}
