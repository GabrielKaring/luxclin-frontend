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
import { useCan } from "@/shared/providers/permissions-provider";
import type { AgendaFilters } from "../hooks/useAgendaFilters";
import { shiftPeriod, type AgendaRange } from "../lib/period";
import { AgendaRoomFilter } from "./AgendaRoomFilter";
import { filterChipClass, filterChipLabel, filterChipSuffix } from "./filterChip";
import { StatusLegend } from "./StatusLegend";

interface Option {
  id: string;
  name: string;
}

interface AgendaToolbarProps {
  date: string;
  onDateChange: (date: string) => void;
  range: AgendaRange;
  onRangeChange: (range: AgendaRange) => void;
  filters: AgendaFilters;
  onFiltersChange: (filters: AgendaFilters) => void;
  professionals: Option[];
  showsProfessionalFilter: boolean;
  equipment: Option[];
  count?: number;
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
  placeholder: string;
  value: string;
  allLabel: string;
  options: Option[];
  count?: number;
  onChange: (value: string) => void;
}

function FilterSelect({
  label,
  placeholder,
  value,
  allLabel,
  options,
  count,
  onChange,
}: Readonly<FilterSelectProps>) {
  const suffix = count !== undefined && <span aria-hidden>{filterChipSuffix(count)}</span>;
  const selected = options.find((option) => option.id === value);

  return (
    <Select value={value} onValueChange={(v) => onChange(v === ALL ? "" : v)}>
      <SelectTrigger className={filterChipClass(value !== "")} aria-label={filterChipLabel(label, count)}>
        <SelectValue
          placeholder={
            <>
              {placeholder}
              {suffix}
            </>
          }
        >
          {selected?.name ?? ""}
          {suffix}
        </SelectValue>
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
  filters,
  onFiltersChange,
  professionals,
  showsProfessionalFilter,
  equipment,
  count,
}: Readonly<AgendaToolbarProps>) {
  const showsResourceFilters = useCan("resources.manage");
  const timeZone = useClinicTimezone();
  const nav = NAV_LABELS[range];

  return (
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

      {showsProfessionalFilter && (
        <FilterSelect
          label="Filtrar por profissional"
          placeholder="Profissionais"
          value={filters.professionalId}
          allLabel="Todos os profissionais"
          options={professionals}
          count={count}
          onChange={(professionalId) => onFiltersChange({ ...filters, professionalId })}
        />
      )}
      {showsResourceFilters && (
        <>
          <AgendaRoomFilter
            value={filters.roomId}
            count={count}
            onChange={(roomId) => onFiltersChange({ ...filters, roomId })}
          />
          <FilterSelect
            label="Filtrar por equipamento"
            placeholder="Equipamentos"
            value={filters.equipmentId}
            allLabel="Todos os equipamentos"
            options={equipment}
            count={count}
            onChange={(equipmentId) => onFiltersChange({ ...filters, equipmentId })}
          />
        </>
      )}

      <div className="ml-auto">
        <StatusLegend />
      </div>
    </div>
  );
}
