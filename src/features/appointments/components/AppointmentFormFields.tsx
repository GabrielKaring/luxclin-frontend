"use client";

import { useEffect } from "react";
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
import type { NewAppointmentForm } from "../schemas";
import {
  useAvailability,
  useProcedureProfessionals,
  useProcedureRooms,
} from "../hooks/useProcedureLookups";
import { TimeSlotField } from "./TimeSlotField";
import { ControlledSelect } from "./ControlledSelect";

interface AppointmentFormFieldsProps {
  control: Control<NewAppointmentForm>;
  register: UseFormRegister<NewAppointmentForm>;
  errors: FieldErrors<NewAppointmentForm>;
  setValue: UseFormSetValue<NewAppointmentForm>;
  patients?: Client[];
  procedures?: Procedure[];
}

export function AppointmentFormFields({
  control,
  register,
  errors,
  setValue,
  patients,
  procedures,
}: AppointmentFormFieldsProps) {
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

  return (
    <>
      <ControlledSelect
        control={control}
        name="patient_id"
        label="Paciente *"
        placeholder="Selecione o paciente"
        options={(patients ?? []).map((p) => ({ value: p.id, label: p.full_name }))}
        error={errors.patient_id?.message}
      />

      <ControlledSelect
        control={control}
        name="procedure_id"
        label="Procedimento *"
        placeholder="Selecione o procedimento"
        options={(procedures ?? []).map((p) => ({ value: p.id, label: `${p.name} (${p.duration_minutes}min)` }))}
        error={errors.procedure_id?.message}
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
          slots={availabilityQuery.data}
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
        hint={
          professionalsQuery.isLoading
            ? "Carregando profissionais..."
            : professionalsQuery.isError
              ? "Erro ao carregar os profissionais do procedimento."
              : professionals?.length === 0
                ? "Nenhum profissional executa este procedimento."
                : undefined
        }
        options={(professionals ?? []).map((p) => ({ value: p.id, label: p.name }))}
        error={errors.professional_id?.message}
      />

      <ControlledSelect
        control={control}
        name="room_id"
        label="Sala *"
        placeholder={procedureId ? "Selecione a sala" : "Selecione o procedimento primeiro"}
        disabled={!procedureId || roomsQuery.isLoading}
        hint={
          roomsQuery.isLoading
            ? "Carregando salas..."
            : roomsQuery.isError
              ? "Erro ao carregar as salas compatíveis."
              : rooms?.length === 0
                ? "Nenhuma sala compatível com este procedimento."
                : undefined
        }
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
