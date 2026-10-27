"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { currentPeriod, monthName, parsePeriod, shiftPeriod, toPeriod } from "@/shared/lib/period";
import { Button } from "./button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

interface LuxPeriodPickerProps {
  value: string;
  onChange: (period: string) => void;
  maxPeriod?: string;
  yearsBack?: number;
  disabled?: boolean;
}

export function LuxPeriodPicker({
  value,
  onChange,
  maxPeriod = currentPeriod(),
  yearsBack = 4,
  disabled,
}: Readonly<LuxPeriodPickerProps>) {
  const { year, month } = parsePeriod(value);
  const lastYear = parsePeriod(maxPeriod).year;
  const firstYear = lastYear - yearsBack;

  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index);
  if (!years.includes(year)) years.unshift(year);

  const atMax = value >= maxPeriod;
  const atMin = value <= toPeriod(years[0], 1);

  const select = (candidate: string) => onChange(candidate > maxPeriod ? maxPeriod : candidate);

  return (
    <div className="flex w-full items-center gap-1 sm:w-auto sm:flex-wrap sm:gap-2">
      <Button
        variant="outline"
        size="icon"
        aria-label="Mês anterior"
        disabled={disabled || atMin}
        onClick={() => select(shiftPeriod(value, -1))}
      >
        <ChevronLeft className="size-4" />
      </Button>

      <Select
        value={String(month)}
        disabled={disabled}
        onValueChange={(next) => select(toPeriod(year, Number(next)))}
      >
        <SelectTrigger
          className="min-w-0 flex-1 px-1.5 capitalize sm:w-40 sm:flex-none sm:px-3"
          aria-label="Mês"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {MONTHS.map((option) => (
            <SelectItem
              key={option}
              value={String(option)}
              disabled={toPeriod(year, option) > maxPeriod}
              className="capitalize"
            >
              {monthName(option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={String(year)}
        disabled={disabled}
        onValueChange={(next) => select(toPeriod(Number(next), month))}
      >
        <SelectTrigger className="w-18 shrink-0 px-1.5 sm:w-28 sm:px-3" aria-label="Ano">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {years.map((option) => (
            <SelectItem key={option} value={String(option)}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Button
        variant="outline"
        size="icon"
        aria-label="Próximo mês"
        disabled={disabled || atMax}
        onClick={() => select(shiftPeriod(value, 1))}
      >
        <ChevronRight className="size-4" />
      </Button>
    </div>
  );
}
