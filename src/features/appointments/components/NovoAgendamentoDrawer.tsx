"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus, Info } from "lucide-react";
import { toast } from "sonner";
import {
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
import { novoAgendamentoSchema, type NovoAgendamento } from "../schemas";

interface NovoAgendamentoDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NovoAgendamentoDrawer({ open, onOpenChange }: NovoAgendamentoDrawerProps) {
  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<NovoAgendamento>({
    resolver: zodResolver(novoAgendamentoSchema),
  });

  function onSubmit(_data: NovoAgendamento) {
    toast.success("Agendamento confirmado com sucesso!");
    reset();
    onOpenChange(false);
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Novo Agendamento"
      subtitle="Preencha os dados para criar um novo agendamento"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit(onSubmit)}>
            <CalendarPlus className="size-4" />
            Confirmar agendamento
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-2.5 rounded-md border border-info-border bg-info-bg px-3 py-2.5">
        <Info className="size-4 text-info-fg mt-0.5 shrink-0" />
        <p className="text-xs text-info-fg leading-relaxed">
          O paciente receberá um SMS de confirmação após o agendamento.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="patient_id">Paciente *</Label>
        <Input
          id="patient_id"
          placeholder="Buscar paciente por nome ou CPF..."
          {...register("patient_id")}
        />
        {errors.patient_id && (
          <p className="text-xs text-danger-fg">{errors.patient_id.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Procedimento *</Label>
        <Select onValueChange={(v) => setValue("procedure_id", v)}>
          <SelectTrigger>
            <SelectValue placeholder="Selecione o procedimento" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="" disabled>Nenhum procedimento cadastrado</SelectItem>
          </SelectContent>
        </Select>
        {errors.procedure_id && (
          <p className="text-xs text-danger-fg">{errors.procedure_id.message}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="date">Data *</Label>
          <Input id="date" type="date" {...register("date")} />
          {errors.date && (
            <p className="text-xs text-danger-fg">{errors.date.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="time">Horário *</Label>
          <Input id="time" type="time" {...register("time")} />
          {errors.time && (
            <p className="text-xs text-danger-fg">{errors.time.message}</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Profissional *</Label>
        <Select onValueChange={(v) => setValue("professional_id", v)}>
          <SelectTrigger>
            <SelectValue placeholder="Selecione o profissional" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="" disabled>Nenhum profissional cadastrado</SelectItem>
          </SelectContent>
        </Select>
        {errors.professional_id && (
          <p className="text-xs text-danger-fg">{errors.professional_id.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Sala</Label>
        <Select onValueChange={(v) => setValue("room_id", v)}>
          <SelectTrigger>
            <SelectValue placeholder="Atribuir automaticamente" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Atribuir automaticamente</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Observações</Label>
        <Textarea
          id="notes"
          placeholder="Informações adicionais sobre o agendamento..."
          rows={3}
          {...register("notes")}
        />
      </div>
    </LuxDrawer>
  );
}
