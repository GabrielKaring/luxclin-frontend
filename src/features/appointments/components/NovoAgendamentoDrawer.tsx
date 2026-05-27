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

  function onSubmit(data: NovoAgendamento) {
    console.log("Novo agendamento:", data);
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
      {/* SMS info banner */}
      <div className="flex items-start gap-2.5 rounded-md border border-info-border bg-info-bg px-3 py-2.5">
        <Info className="size-4 text-info-fg mt-0.5 shrink-0" />
        <p className="text-xs text-info-fg leading-relaxed">
          O paciente receberá um SMS de confirmação após o agendamento.
        </p>
      </div>

      {/* Paciente */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="pacienteId">Paciente *</Label>
        <Input
          id="pacienteId"
          placeholder="Buscar paciente por nome ou CPF..."
          {...register("pacienteId")}
        />
        {errors.pacienteId && (
          <p className="text-xs text-danger-fg">{errors.pacienteId.message}</p>
        )}
      </div>

      {/* Procedimento */}
      <div className="flex flex-col gap-1.5">
        <Label>Procedimento *</Label>
        <Select onValueChange={(v) => setValue("procedimentoId", v)}>
          <SelectTrigger>
            <SelectValue placeholder="Selecione o procedimento" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="placeholder">Nenhum procedimento cadastrado</SelectItem>
          </SelectContent>
        </Select>
        {errors.procedimentoId && (
          <p className="text-xs text-danger-fg">{errors.procedimentoId.message}</p>
        )}
      </div>

      {/* Data e Horário */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="data">Data *</Label>
          <Input id="data" type="date" {...register("data")} />
          {errors.data && (
            <p className="text-xs text-danger-fg">{errors.data.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="horario">Horário *</Label>
          <Input id="horario" type="time" {...register("horario")} />
          {errors.horario && (
            <p className="text-xs text-danger-fg">{errors.horario.message}</p>
          )}
        </div>
      </div>

      {/* Profissional */}
      <div className="flex flex-col gap-1.5">
        <Label>Profissional *</Label>
        <Select onValueChange={(v) => setValue("profissionalId", v)}>
          <SelectTrigger>
            <SelectValue placeholder="Selecione o profissional" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="placeholder">Nenhum profissional cadastrado</SelectItem>
          </SelectContent>
        </Select>
        {errors.profissionalId && (
          <p className="text-xs text-danger-fg">{errors.profissionalId.message}</p>
        )}
      </div>

      {/* Sala */}
      <div className="flex flex-col gap-1.5">
        <Label>Sala</Label>
        <Select onValueChange={(v) => setValue("salaId", v)}>
          <SelectTrigger>
            <SelectValue placeholder="Atribuir automaticamente" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Atribuir automaticamente</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Observações */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="observacoes">Observações</Label>
        <Textarea
          id="observacoes"
          placeholder="Informações adicionais sobre o agendamento..."
          rows={3}
          {...register("observacoes")}
        />
      </div>
    </LuxDrawer>
  );
}
