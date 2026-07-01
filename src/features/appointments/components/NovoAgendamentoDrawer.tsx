"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus } from "lucide-react";
import {
  LuxConflictBanner,
  LuxDrawer,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@/shared/ui";
import { usePatients } from "@/features/patients/hooks/usePatients";
import { useProcedures } from "@/features/procedures/hooks/useProcedures";
import { useProfessionals } from "@/features/professionals/hooks/useProfessionals";
import { useAllRooms } from "@/features/rooms/hooks/useRooms";
import { novoAgendamentoSchema, type NovoAgendamento } from "../schemas";
import { useCreateAppointment } from "../hooks/useAppointments";
import { AppointmentConflictError, conflictLabel } from "../lib/errors";

interface NovoAgendamentoDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pré-preenchimento ao clicar num slot livre da grade. */
  prefill?: { date?: string; time?: string; professionalId?: string };
}

export function NovoAgendamentoDrawer({ open, onOpenChange, prefill }: NovoAgendamentoDrawerProps) {
  const [conflict, setConflict] = useState<string | null>(null);

  const { data: patients } = usePatients();
  const { data: procedures } = useProcedures();
  const { data: professionals } = useProfessionals();
  const { data: rooms } = useAllRooms();
  const createAppointment = useCreateAppointment();

  const {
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
      if (error instanceof AppointmentConflictError) setConflict(conflictLabel(error.conflict));
    }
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
        <LuxConflictBanner
          title="Conflito de recurso"
          message={conflict}
          onDismiss={() => setConflict(null)}
        />
      )}

      <div className="flex flex-col gap-1.5">
        <Label>Paciente *</Label>
        <Select onValueChange={(v) => setValue("patient_id", v)}>
          <SelectTrigger><SelectValue placeholder="Selecione o paciente" /></SelectTrigger>
          <SelectContent>
            {patients?.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {errors.patient_id && <p className="text-xs text-danger-fg">{errors.patient_id.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Procedimento *</Label>
        <Select onValueChange={(v) => setValue("procedure_id", v)}>
          <SelectTrigger><SelectValue placeholder="Selecione o procedimento" /></SelectTrigger>
          <SelectContent>
            {procedures?.data.map((p) => (
              <SelectItem key={p.id} value={p.id}>{p.name} ({p.duration_minutes}min)</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.procedure_id && <p className="text-xs text-danger-fg">{errors.procedure_id.message}</p>}
      </div>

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

      <div className="flex flex-col gap-1.5">
        <Label>Profissional *</Label>
        <Select onValueChange={(v) => setValue("professional_id", v)}>
          <SelectTrigger><SelectValue placeholder="Selecione o profissional" /></SelectTrigger>
          <SelectContent>
            {professionals?.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {errors.professional_id && <p className="text-xs text-danger-fg">{errors.professional_id.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Sala *</Label>
        <Select onValueChange={(v) => setValue("room_id", v)}>
          <SelectTrigger><SelectValue placeholder="Selecione a sala" /></SelectTrigger>
          <SelectContent>
            {rooms?.data.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {errors.room_id && <p className="text-xs text-danger-fg">{errors.room_id.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Observações</Label>
        <Textarea id="notes" placeholder="Informações adicionais..." rows={3} {...register("notes")} />
      </div>
    </LuxDrawer>
  );
}
