"use client";

import { PaginatedPicker } from "@/shared/ui";
import { useRoomOptions } from "@/shared/api/lookups";
import { pagedSelectSource, useOptionsPager } from "@/shared/hooks/useOptionsPager";

interface AgendaRoomFilterProps {
  value: string;
  onChange: (roomId: string) => void;
}

export function AgendaRoomFilter({ value, onChange }: Readonly<AgendaRoomFilterProps>) {
  const pager = useOptionsPager();
  const query = useRoomOptions(pager.params);

  return (
    <PaginatedPicker
      value={value}
      onChange={onChange}
      label="Filtrar por sala"
      hideLabel
      floating
      className="w-full sm:w-44"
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
