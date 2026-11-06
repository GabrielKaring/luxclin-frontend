"use client";

import * as React from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import {
  calendarDate,
  displayDate,
  localDate,
  maskDisplayDate,
  parseDisplayDate,
  todayDate,
} from "@/shared/lib/datetime";
import { Button } from "./button";
import { Input, type InputProps } from "./input";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "./popover";

const LuxCalendar = React.lazy(() =>
  import("./lux-calendar").then((module) => ({ default: module.LuxCalendar })),
);

export interface LuxDatePickerProps
  extends Omit<InputProps, "value" | "defaultValue" | "onChange" | "type" | "min" | "max"> {
  value: string;
  onValueChange: (value: string) => void;
  timeZone?: string;
  minDate?: string;
  error?: string;
  minDateMessage?: string;
}

function isBefore(date: string | undefined, minDate: string | undefined): boolean {
  return !!date && !!minDate && date < minDate;
}

export const LuxDatePicker = React.forwardRef<HTMLInputElement, LuxDatePickerProps>(
  (
    {
      value,
      onValueChange,
      timeZone,
      minDate,
      error,
      minDateMessage,
      id,
      disabled,
      className,
      onBlur,
      ...props
    },
    ref,
  ) => {
    const messageId = React.useId();
    const inputRef = React.useRef<HTMLInputElement | null>(null);
    const [open, setOpen] = React.useState(false);
    const [text, setText] = React.useState(() => displayDate(value));
    const [syncedValue, setSyncedValue] = React.useState(value);

    const fieldValue = (candidate: string) => {
      const parsed = parseDisplayDate(candidate);
      return parsed && !isBefore(parsed, minDate) ? parsed : "";
    };

    if (value !== syncedValue) {
      setSyncedValue(value);
      if (fieldValue(text) !== value) setText(displayDate(value));
    }

    const tooEarly = isBefore(parseDisplayDate(text), minDate);
    const message = tooEarly ? minDateMessage : error;

    const setRefs = (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    };

    function handleTextChange(event: React.ChangeEvent<HTMLInputElement>) {
      const masked = maskDisplayDate(event.target.value);
      const next = fieldValue(masked);
      setText(masked);
      setSyncedValue(next);
      onValueChange(next);
    }

    function handleSelect(date: Date) {
      const next = calendarDate(date);
      setText(displayDate(next));
      setSyncedValue(next);
      onValueChange(next);
      setOpen(false);
    }

    return (
      <div className="flex flex-col gap-1.5">
        <Popover open={open} onOpenChange={setOpen} modal>
          <PopoverAnchor asChild>
            <div className="flex w-full items-center gap-2">
              <Input
                {...props}
                ref={setRefs}
                id={id}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="dd/mm/aaaa"
                maxLength={10}
                value={text}
                disabled={disabled}
                className={cn("min-w-0 flex-1", className)}
                onChange={handleTextChange}
                onBlur={onBlur}
                aria-invalid={message || tooEarly ? true : undefined}
                aria-describedby={message ? messageId : undefined}
              />
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                  disabled={disabled}
                  aria-label="Abrir calendário"
                >
                  <CalendarDays aria-hidden="true" />
                </Button>
              </PopoverTrigger>
            </div>
          </PopoverAnchor>
          <PopoverContent
            aria-label="Calendário"
            className="max-h-(--radix-popover-content-available-height) w-auto overflow-y-auto p-2 pointer-coarse:p-1"
            collisionPadding={1}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              inputRef.current?.focus();
            }}
          >
            <React.Suspense fallback={<div aria-busy="true" className="size-72" />}>
              <LuxCalendar
                selected={localDate(value)}
                today={localDate(todayDate(timeZone))}
                minDate={minDate ? localDate(minDate) : undefined}
                onSelect={handleSelect}
              />
            </React.Suspense>
          </PopoverContent>
        </Popover>
        {message && (
          <p id={messageId} className="text-body-sm text-danger-fg">
            {message}
          </p>
        )}
      </div>
    );
  },
);
LuxDatePicker.displayName = "LuxDatePicker";
