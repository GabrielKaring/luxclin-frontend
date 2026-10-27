"use client";

import { PaginatedPicker } from "@/shared/ui";
import { useRoomOptions } from "@/shared/api/lookups";
import { pagedSelectSource, useOptionsPager } from "@/shared/hooks/useOptionsPager";
import { filterChipClass, filterChipLabel, filterChipSuffix } from "./filterChip";

interface AgendaRoomFilterProps {
  value: string;
  count?: number;
  onChange: (roomId: string) => void;
}

export function AgendaRoomFilter({ value, count, onChange }: Readonly<AgendaRoomFilterProps>) {
  const pager = useOptionsPager();
  const query = useRoomOptions(pager.params);

  return (
    <PaginatedPicker
      value={value}
      onChange={onChange}
      label={filterChipLabel("Filtrar por sala", count)}
      hideLabel
      floating
      className="w-full sm:w-auto"
      triggerClassName={filterChipClass(value !== "")}
      triggerSuffix={filterChipSuffix(count)}
      placeholder="Salas"
      emptyLabel="Todas as salas"
      source={pagedSelectSource(pager, query, (room) => ({ value: room.id, label: room.name }))}
      messages={{
        searchLabel: "Buscar sala",
        itemLabel: "salas",
        loading: "Carregando salas...",
        error: "Erro ao carregar as salas.",
        empty: "Nenhuma sala cadastrada.",
        noResults: "Nenhuma sala encontrada para a busca.",
      }}
    />
  );
}
