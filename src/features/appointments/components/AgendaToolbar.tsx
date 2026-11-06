"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button, LuxSegmentedControl } from "@/shared/ui";
import { useEquipmentOptions } from "@/shared/api/lookups";
import { todayDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";
import type { AgendaFilters } from "../hooks/useAgendaFilters";
import { shiftPeriod, type AgendaRange } from "../lib/period";
import { AgendaFilterSelect, type FilterOptionsQuery } from "./AgendaFilterSelect";
import { AgendaRoomFilter } from "./AgendaRoomFilter";
import { StatusLegend } from "./StatusLegend";

interface AgendaToolbarProps {
  date: string;
  onDateChange: (date: string) => void;
  range: AgendaRange;
  onRangeChange: (range: AgendaRange) => void;
  filters: AgendaFilters;
  onFiltersChange: (filters: AgendaFilters) => void;
  professionals: FilterOptionsQuery;
  showsProfessionalFilter: boolean;
  count?: number;
}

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

export function AgendaToolbar({
  date,
  onDateChange,
  range,
  onRangeChange,
  filters,
  onFiltersChange,
  professionals,
  showsProfessionalFilter,
  count,
}: Readonly<AgendaToolbarProps>) {
  const showsResourceFilters = useCan("resources.manage");
  const equipment = useEquipmentOptions({ enabled: showsResourceFilters });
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
        <AgendaFilterSelect
          label="Filtrar por profissional"
          placeholder="Profissionais"
          value={filters.professionalId}
          allLabel="Todos os profissionais"
          options={professionals}
          messages={{
            loading: "Carregando profissionais...",
            error: "Erro ao carregar os profissionais.",
            empty: "Nenhum profissional cadastrado.",
          }}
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
          <AgendaFilterSelect
            label="Filtrar por equipamento"
            placeholder="Equipamentos"
            value={filters.equipmentId}
            allLabel="Todos os equipamentos"
            options={equipment}
            messages={{
              loading: "Carregando equipamentos...",
              error: "Erro ao carregar os equipamentos.",
              empty: "Nenhum equipamento cadastrado.",
            }}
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
