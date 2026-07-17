"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus } from "lucide-react";
import { LuxConflictBanner, LuxDrawer, Button, Input, Label, Textarea } from "@/shared/ui";
import {
  useClientOptions,
  useProcedureOptions,
  useProfessionalOptions,
  useRoomOptions,
} from "@/shared/api/lookups";
import { novoAgendamentoSchema, type NovoAgendamento } from "../schemas";
import { useCreateAppointment } from "../hooks/useAppointments";
import { AppointmentConflictError, conflictLabel } from "../lib/errors";
import { slotDate, slotTime } from "../lib/datetime";
import { ControlledSelect } from "./ControlledSelect";

interface ConflictState {
  message: string;
  suggestions: string[];
}

interface NovoAgendamentoDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pré-preenchimento ao clicar num slot livre da grade. */
  prefill?: { date?: string; time?: string; professionalId?: string };
}

export function NovoAgendamentoDrawer({ open, onOpenChange, prefill }: NovoAgendamentoDrawerProps) {
  const [conflict, setConflict] = useState<ConflictState | null>(null);

  const { data: patients } = useClientOptions();
  const { data: procedures } = useProcedureOptions();
  const { data: professionals } = useProfessionalOptions();
  const { data: rooms } = useRoomOptions();
  const createAppointment = useCreateAppointment();

  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<NovoAgendamento>({ resolver: zodResolver(novoAgendamentoSchema) });

  useEffect(() => {
    if (!open) return;
    reset();
    setConflict(null);
    if (prefill?.date) setValue("date", prefill.date);
    if (prefill?.time) setValue("time", prefill.time);
    if (prefill?.professionalId) setValue("professional_id", prefill.professionalId);
  }, [open, prefill, reset, setValue]);

  async function onSubmit(data: NovoAgendamento) {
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
        <div className="flex flex-col gap-2">
          <LuxConflictBanner
            title="Conflito de recurso"
            message={conflict.message}
            onDismiss={() => setConflict(null)}
          />
          {conflict.suggestions.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <p id="suggestions-label" className="text-caption text-neutral-600">
                Próximos horários livres:
              </p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-labelledby="suggestions-label">
                {conflict.suggestions.map((iso) => (
                  <Button
                    key={iso}
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Selecionar horário ${slotTime(iso)}`}
                    onClick={() => applySuggestion(iso)}
                  >
                    {slotTime(iso)}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="time">Horário *</Label>
          <Input id="time" type="time" {...register("time")} />
          {errors.time && <p className="text-xs text-danger-fg">{errors.time.message}</p>}
        </div>
      </div>

      <ControlledSelect
        control={control}
        name="professional_id"
        label="Profissional *"
        placeholder="Selecione o profissional"
        options={(professionals ?? []).map((p) => ({ value: p.id, label: p.name }))}
        error={errors.professional_id?.message}
      />

      <ControlledSelect
        control={control}
        name="room_id"
        label="Sala *"
        placeholder="Selecione a sala"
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
