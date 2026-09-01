"use client";

import { useEffect, useMemo } from "react";
import {
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import { Input, Label, Textarea } from "@/shared/ui";
import type { Client } from "@/shared/types/client";
import type { Procedure } from "@/shared/types/procedure";
import type { AppointmentForm } from "../schemas";
import {
  useAvailability,
  useProcedureProfessionals,
  useProcedureRooms,
} from "../hooks/useProcedureLookups";
import { calendarDate, formatTime } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { TimeSlotField } from "./TimeSlotField";
import { ControlledSelect } from "./ControlledSelect";

interface AppointmentFormFieldsProps {
  control: Control<AppointmentForm>;
  register: UseFormRegister<AppointmentForm>;
  errors: FieldErrors<AppointmentForm>;
  setValue: UseFormSetValue<AppointmentForm>;
  patients: Client[] | undefined;
  procedures: Procedure[] | undefined;
  lockPatient?: boolean;
  editing?: EditingSlot;
  selectedNames?: { patient?: string; procedure?: string };
}

export interface EditingSlot {
  startsAt: string;
  professionalId: string;
  procedureId: string;
}

interface LookupHintMessages {
  loading: string;
  error: string;
  empty: string;
}

function lookupHint(
  query: { isLoading: boolean; isError: boolean },
  items: unknown[] | undefined,
  messages: LookupHintMessages,
): string | undefined {
  if (query.isLoading) return messages.loading;
  if (query.isError) return messages.error;
  if (items?.length === 0) return messages.empty;
  return undefined;
}

export function AppointmentFormFields({
  control,
  register,
  errors,
  setValue,
  patients,
  procedures,
  lockPatient,
  editing,
  selectedNames,
}: Readonly<AppointmentFormFieldsProps>) {
  const timeZone = useClinicTimezone();
  const procedureId = useWatch({ control, name: "procedure_id" });
  const professionalId = useWatch({ control, name: "professional_id" });
  const roomId = useWatch({ control, name: "room_id" });
  const date = useWatch({ control, name: "date" });

  const professionalsQuery = useProcedureProfessionals(procedureId);
  const roomsQuery = useProcedureRooms(procedureId);
  const availabilityQuery = useAvailability(procedureId, professionalId, date);
  const professionals = professionalsQuery.data;
  const rooms = roomsQuery.data;

  // Trocar o procedimento revalida as seleções dependentes: o que ficou fora
  // da nova lista é limpo; o que segue válido é preservado.
  useEffect(() => {
    if (professionals && professionalId && !professionals.some((p) => p.id === professionalId)) {
      setValue("professional_id", "");
    }
  }, [professionals, professionalId, setValue]);

  useEffect(() => {
    if (rooms && roomId && !rooms.some((r) => r.id === roomId)) {
      setValue("room_id", "");
    }
  }, [rooms, roomId, setValue]);

  const slots = useMemo(() => {
    const available = availabilityQuery.data;
    if (!available || !editing) return available;

    const keepsResources =
      editing.professionalId === professionalId && editing.procedureId === procedureId;
    if (!keepsResources || calendarDate(editing.startsAt, timeZone) !== date) return available;
    if (available.some((iso) => formatTime(iso, timeZone) === formatTime(editing.startsAt, timeZone)))
      return available;

    return [...available, editing.startsAt].sort(
      (a, b) => new Date(a).getTime() - new Date(b).getTime(),
    );
  }, [availabilityQuery.data, editing, professionalId, procedureId, date, timeZone]);

  return (
    <>
      <ControlledSelect
        control={control}
        name="patient_id"
        label="Paciente *"
        placeholder="Selecione o paciente"
        options={(patients ?? []).map((p) => ({ value: p.id, label: p.full_name }))}
        error={errors.patient_id?.message}
        fallbackLabel={selectedNames?.patient}
        disabled={lockPatient}
        hint={lockPatient ? "O paciente não pode ser alterado na edição." : undefined}
      />

      <ControlledSelect
        control={control}
        name="procedure_id"
        label="Procedimento *"
        placeholder="Selecione o procedimento"
        options={(procedures ?? []).map((p) => ({ value: p.id, label: `${p.name} (${p.duration_minutes}min)` }))}
        error={errors.procedure_id?.message}
        fallbackLabel={selectedNames?.procedure}
      />

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="date">Data *</Label>
          <Input id="date" type="date" {...register("date")} />
          {errors.date && <p className="text-xs text-danger-fg">{errors.date.message}</p>}
        </div>
        <TimeSlotField
          control={control}
          name="time"
          error={errors.time?.message}
          slots={slots}
          isLoading={availabilityQuery.isLoading}
          isError={availabilityQuery.isError}
          enabled={!!procedureId && !!professionalId && !!date}
        />
      </div>

      <ControlledSelect
        control={control}
        name="professional_id"
        label="Profissional *"
        placeholder={procedureId ? "Selecione o profissional" : "Selecione o procedimento primeiro"}
        disabled={!procedureId || professionalsQuery.isLoading}
        hint={lookupHint(professionalsQuery, professionals, {
          loading: "Carregando profissionais...",
          error: "Erro ao carregar os profissionais do procedimento.",
          empty: "Nenhum profissional executa este procedimento.",
        })}
        options={(professionals ?? []).map((p) => ({ value: p.id, label: p.name }))}
        error={errors.professional_id?.message}
      />

      <ControlledSelect
        control={control}
        name="room_id"
        label="Sala *"
        placeholder={procedureId ? "Selecione a sala" : "Selecione o procedimento primeiro"}
        disabled={!procedureId || roomsQuery.isLoading}
        hint={lookupHint(roomsQuery, rooms, {
          loading: "Carregando salas...",
          error: "Erro ao carregar as salas compatíveis.",
          empty: "Nenhuma sala compatível com este procedimento.",
        })}
        options={(rooms ?? []).map((r) => ({ value: r.id, label: r.name }))}
        error={errors.room_id?.message}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Observações</Label>
        <Textarea id="notes" placeholder="Informações adicionais..." rows={3} {...register("notes")} />
      </div>
    </>
  );
}
