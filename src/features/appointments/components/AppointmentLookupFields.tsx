"use client";

import type { Control } from "react-hook-form";
import { PaginatedSelect } from "@/shared/ui";
import { useClientOptions, useProcedureOptions } from "@/shared/api/lookups";
import { pagedSelectSource, useOptionsPager } from "@/shared/hooks/useOptionsPager";
import type { AppointmentForm } from "../schemas";

interface LookupFieldProps {
  control: Control<AppointmentForm>;
  error?: string;
  selectedLabel?: string;
}

interface PatientSelectProps extends LookupFieldProps {
  locked?: boolean;
}

export function PatientSelect({ control, error, selectedLabel, locked }: Readonly<PatientSelectProps>) {
  const pager = useOptionsPager();
  const query = useClientOptions(pager.params, { enabled: !locked });

  return (
    <PaginatedSelect
      control={control}
      name="patient_id"
      label="Paciente *"
      placeholder="Selecione o paciente"
      source={pagedSelectSource(pager, query, (client) => ({ value: client.id, label: client.full_name }))}
      messages={{
        searchLabel: "Buscar paciente",
        itemLabel: "pacientes",
        loading: "Carregando pacientes...",
        error: "Erro ao carregar os pacientes.",
        empty: "Nenhum paciente ativo cadastrado. Cadastre o paciente em Pacientes.",
        noResults: "Nenhum paciente encontrado para a busca.",
      }}
      selectedLabel={selectedLabel}
      error={error}
      disabled={locked}
      hint={locked ? "O paciente não pode ser alterado na edição." : undefined}
    />
  );
}

export function ProcedureSelect({ control, error, selectedLabel }: Readonly<LookupFieldProps>) {
  const pager = useOptionsPager();
  const query = useProcedureOptions(pager.params);

  return (
    <PaginatedSelect
      control={control}
      name="procedure_id"
      label="Procedimento *"
      placeholder="Selecione o procedimento"
      source={pagedSelectSource(pager, query, (procedure) => ({
        value: procedure.id,
        label: `${procedure.name} (${procedure.duration_minutes}min)`,
      }))}
      messages={{
        searchLabel: "Buscar procedimento",
        itemLabel: "procedimentos",
        loading: "Carregando procedimentos...",
        error: "Erro ao carregar os procedimentos.",
        empty: "Nenhum procedimento ativo cadastrado. Cadastre o procedimento em Procedimentos.",
        noResults: "Nenhum procedimento encontrado para a busca.",
      }}
      selectedLabel={selectedLabel}
      error={error}
    />
  );
}
