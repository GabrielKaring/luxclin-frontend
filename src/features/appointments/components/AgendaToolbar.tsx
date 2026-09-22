"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  Button,
  LuxSegmentedControl,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import { todayDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { shiftPeriod, type AgendaRange } from "../lib/period";
import { StatusLegend } from "./StatusLegend";

interface Option {
  id: string;
  name: string;
}

export interface AgendaFilters {
  professionalId: string;
  roomId: string;
  equipmentId: string;
}

interface AgendaToolbarProps {
  date: string;
  onDateChange: (date: string) => void;
  range: AgendaRange;
  onRangeChange: (range: AgendaRange) => void;
  showFilters: boolean;
  showResourceFilters: boolean;
  filters: AgendaFilters;
  onFiltersChange: (filters: AgendaFilters) => void;
  professionals: Option[];
  rooms: Option[];
  equipment: Option[];
}

const ALL = "all";

const RANGES = [
  { value: "day", label: "Dia" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
] as const;

const NAV_LABELS: Record<AgendaRange, { previous: string; next: string }> = {
  day: { previous: "Dia anterior", next: "Próximo dia" },
  week: { previous: "Semana anterior", next: "Próxima semana" },
  month: { previous: "Mês anterior", next: "Próximo mês" },
};

interface FilterSelectProps {
  label: string;
  value: string;
  allLabel: string;
  options: Option[];
  onChange: (value: string) => void;
}

function FilterSelect({ label, value, allLabel, options, onChange }: Readonly<FilterSelectProps>) {
  return (
    <Select value={value || ALL} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
      <SelectTrigger className="w-48" aria-label={label}>
        <SelectValue placeholder={allLabel} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.id} value={option.id}>
            {option.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function AgendaToolbar({
  date,
  onDateChange,
  range,
  onRangeChange,
  showFilters,
  showResourceFilters,
  filters,
  onFiltersChange,
  professionals,
  rooms,
  equipment,
}: Readonly<AgendaToolbarProps>) {
  const timeZone = useClinicTimezone();
  const nav = NAV_LABELS[range];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label={nav.previous}
            onClick={() => onDateChange(shiftPeriod(range, date, -1))}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={nav.next}
            onClick={() => onDateChange(shiftPeriod(range, date, 1))}
          >
            <ChevronRight />
          </Button>
          <Button variant="outline" size="sm" onClick={() => onDateChange(todayDate(timeZone))}>
            Hoje
          </Button>
        </div>

        <LuxSegmentedControl
          label="Período da agenda"
          value={range}
          options={RANGES}
          onValueChange={onRangeChange}
        />

        <div className="ml-auto">
          <StatusLegend />
        </div>
      </div>

      {showFilters && (
        <div className="flex flex-wrap items-center gap-3">
          <FilterSelect
            label="Filtrar por profissional"
            value={filters.professionalId}
            allLabel="Todos os profissionais"
            options={professionals}
            onChange={(professionalId) => onFiltersChange({ ...filters, professionalId })}
          />
          {showResourceFilters && (
            <>
              <FilterSelect
                label="Filtrar por sala"
                value={filters.roomId}
                allLabel="Todas as salas"
                options={rooms}
                onChange={(roomId) => onFiltersChange({ ...filters, roomId })}
              />
              <FilterSelect
                label="Filtrar por equipamento"
                value={filters.equipmentId}
                allLabel="Todos os equipamentos"
                options={equipment}
                onChange={(equipmentId) => onFiltersChange({ ...filters, equipmentId })}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
