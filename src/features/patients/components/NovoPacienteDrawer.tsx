"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus, Mail } from "lucide-react";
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
import { novoPacienteSchema, type NovoPaciente } from "../schemas";

interface NovoPacienteDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NovoPacienteDrawer({ open, onOpenChange }: NovoPacienteDrawerProps) {
  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<NovoPaciente>({
    resolver: zodResolver(novoPacienteSchema),
  });

  function onSubmit(_data: NovoPaciente) {
    toast.success("Paciente cadastrado com sucesso!");
    reset();
    onOpenChange(false);
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Novo Paciente"
      subtitle="Preencha os dados para cadastrar um novo paciente"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit(onSubmit)}>
            <UserPlus className="size-4" />
            Cadastrar paciente
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Nome completo *</Label>
        <Input id="name" placeholder="Ex: Maria Silva" {...register("name")} />
        {errors.name && (
          <p className="text-xs text-danger-fg">{errors.name.message}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cpf">CPF</Label>
          <Input id="cpf" placeholder="000.000.000-00" {...register("cpf")} />
          {errors.cpf && (
            <p className="text-xs text-danger-fg">{errors.cpf.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="birth_date">Data de nascimento</Label>
          <Input id="birth_date" type="date" {...register("birth_date")} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="phone">Telefone</Label>
          <Input id="phone" placeholder="(00) 00000-0000" {...register("phone")} />
          {errors.phone && (
            <p className="text-xs text-danger-fg">{errors.phone.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Gênero</Label>
          <Select onValueChange={(v) => setValue("gender", v as NovoPaciente["gender"])}>
            <SelectTrigger>
              <SelectValue placeholder="Selecionar" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="female">Feminino</SelectItem>
              <SelectItem value="male">Masculino</SelectItem>
              <SelectItem value="other">Outro</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">E-mail</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-neutral-400 pointer-events-none" />
          <Input
            id="email"
            type="email"
            placeholder="paciente@email.com"
            className="pl-8"
            {...register("email")}
          />
        </div>
        {errors.email && (
          <p className="text-xs text-danger-fg">{errors.email.message}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Origem</Label>
        <Select onValueChange={(v) => setValue("source", v)}>
          <SelectTrigger>
            <SelectValue placeholder="Como nos conheceu?" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="referral">Indicação</SelectItem>
            <SelectItem value="instagram">Instagram</SelectItem>
            <SelectItem value="google">Google</SelectItem>
            <SelectItem value="other">Outro</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Observações</Label>
        <Textarea
          id="notes"
          placeholder="Alergias, preferências ou informações relevantes..."
          rows={3}
          {...register("notes")}
        />
      </div>
    </LuxDrawer>
  );
}
