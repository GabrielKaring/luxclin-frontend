"use client";

import type { Control, FieldValues, Path } from "react-hook-form";
import { PaginatedSelect } from "@/shared/ui";
import { useRoomOptions } from "@/shared/api/lookups";
import { pagedSelectSource, useOptionsPager } from "@/shared/hooks/useOptionsPager";

interface RoomSelectProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  placeholder: string;
  activeOnly?: boolean;
  emptyLabel?: string;
  selectedLabel?: string;
  error?: string;
}

export function RoomSelect<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  activeOnly,
  emptyLabel,
  selectedLabel,
  error,
}: Readonly<RoomSelectProps<T>>) {
  const pager = useOptionsPager();
  const query = useRoomOptions(pager.params, { active: activeOnly });

  return (
    <PaginatedSelect
      control={control}
      name={name}
      label={label}
      placeholder={placeholder}
      source={pagedSelectSource(pager, query, (room) => ({ value: room.id, label: room.name }))}
      messages={{
        searchLabel: "Buscar sala",
        itemLabel: "salas",
        loading: "Carregando salas...",
        error: "Erro ao carregar as salas.",
        empty: activeOnly
          ? "Nenhuma sala ativa cadastrada. Cadastre a sala em Salas e equipamentos."
          : "Nenhuma sala cadastrada. Cadastre a sala em Salas e equipamentos.",
        noResults: "Nenhuma sala encontrada para a busca.",
      }}
      emptyLabel={emptyLabel}
      selectedLabel={selectedLabel}
      error={error}
    />
  );
}
