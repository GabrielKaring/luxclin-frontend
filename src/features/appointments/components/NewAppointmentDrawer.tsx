"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus } from "lucide-react";
import { LuxDrawer, Button, Input, Label, Textarea } from "@/shared/ui";
import { useClientOptions, useProcedureOptions } from "@/shared/api/lookups";
import { newAppointmentFormSchema, type NewAppointmentForm } from "../schemas";
import { useCreateAppointment } from "../hooks/useAppointments";
import {
  useAvailability,
  useProcedureProfessionals,
  useProcedureRooms,
} from "../hooks/useProcedureLookups";
import { ConflictSuggestions } from "./ConflictSuggestions";
import { TimeSlotField } from "./TimeSlotField";
import { AppointmentConflictError, conflictLabel } from "../lib/errors";
import { slotDate, slotTime } from "../lib/datetime";
import { ControlledSelect } from "./ControlledSelect";

interface ConflictState {
  message: string;
  suggestions: string[];
}

interface NewAppointmentDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pré-preenchimento ao clicar num slot livre da grade. */
  prefill?: { date?: string; time?: string; professionalId?: string };
}

export function NewAppointmentDrawer({ open, onOpenChange, prefill }: NewAppointmentDrawerProps) {
  const [conflict, setConflict] = useState<ConflictState | null>(null);

  const { data: patients } = useClientOptions();
  const { data: procedures } = useProcedureOptions();
  const createAppointment = useCreateAppointment();

  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<NewAppointmentForm>({ resolver: zodResolver(newAppointmentFormSchema) });

  // Encadeamento: profissional e sala dependem do procedimento selecionado.
  const procedureId = useWatch({ control, name: "procedure_id" });
  const professionalId = useWatch({ control, name: "professional_id" });
  const roomId = useWatch({ control, name: "room_id" });
  const professionalsQuery = useProcedureProfessionals(procedureId);
  const roomsQuery = useProcedureRooms(procedureId);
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

  const date = useWatch({ control, name: "date" });
  const availabilityQuery = useAvailability(procedureId, professionalId, date);

  useEffect(() => {
    if (!open) return;
    reset();
    setConflict(null);
    if (prefill?.date) setValue("date", prefill.date);
    if (prefill?.time) setValue("time", prefill.time);
    if (prefill?.professionalId) setValue("professional_id", prefill.professionalId);
  }, [open, prefill, reset, setValue]);

  async function onSubmit(data: NewAppointmentForm) {
    setConflict(null);
    try {
      await createAppointment.mutateAsync({
        client_id: data.patient_id,
        professional_id: data.professional_id,
        procedure_id: data.procedure_id,
        room_id: data.room_id,
        starts_at: new Date(`${data.date}T${data.time}:00`).toISOString(),
        notes: data.notes,
      });
      onOpenChange(false);
    } catch (error) {
      if (error instanceof AppointmentConflictError) {
        setConflict({ message: conflictLabel(error.conflict), suggestions: error.suggestions });
      }
    }
  }

  function applySuggestion(iso: string) {
    setValue("date", slotDate(iso));
    setValue("time", slotTime(iso));
    setConflict(null);
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Novo Agendamento"
      subtitle="Preencha os dados para criar um novo agendamento"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={createAppointment.isPending}>
            <CalendarPlus className="size-4" />
            {createAppointment.isPending ? "Salvando..." : "Confirmar agendamento"}
          </Button>
        </>
      }
    >
      {conflict && (
        <ConflictSuggestions
          message={conflict.message}
          suggestions={conflict.suggestions}
          onDismiss={() => setConflict(null)}
          onSelect={applySuggestion}
        />
      )}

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
    </LuxDrawer>
  );
}
