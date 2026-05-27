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

  function onSubmit(data: NovoPaciente) {
    console.log("Novo paciente:", data);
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
      {/* Nome completo */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nome">Nome completo *</Label>
        <Input id="nome" placeholder="Ex: Maria Silva" {...register("nome")} />
        {errors.nome && (
          <p className="text-xs text-danger-fg">{errors.nome.message}</p>
        )}
      </div>

      {/* CPF + Nascimento */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cpf">CPF</Label>
          <Input id="cpf" placeholder="000.000.000-00" {...register("cpf")} />
          {errors.cpf && (
            <p className="text-xs text-danger-fg">{errors.cpf.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="nascimento">Data de nascimento</Label>
          <Input id="nascimento" type="date" {...register("nascimento")} />
        </div>
      </div>

      {/* Telefone + Gênero */}
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="telefone">Telefone</Label>
          <Input id="telefone" placeholder="(00) 00000-0000" {...register("telefone")} />
          {errors.telefone && (
            <p className="text-xs text-danger-fg">{errors.telefone.message}</p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Gênero</Label>
          <Select onValueChange={(v) => setValue("genero", v as NovoPaciente["genero"])}>
            <SelectTrigger>
              <SelectValue placeholder="Selecionar" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="feminino">Feminino</SelectItem>
              <SelectItem value="masculino">Masculino</SelectItem>
              <SelectItem value="outro">Outro</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* E-mail */}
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

      {/* Origem */}
      <div className="flex flex-col gap-1.5">
        <Label>Origem</Label>
        <Select onValueChange={(v) => setValue("origem", v)}>
          <SelectTrigger>
            <SelectValue placeholder="Como nos conheceu?" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="indicacao">Indicação</SelectItem>
            <SelectItem value="instagram">Instagram</SelectItem>
            <SelectItem value="google">Google</SelectItem>
            <SelectItem value="outro">Outro</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Observações */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="observacoes">Observações</Label>
        <Textarea
          id="observacoes"
          placeholder="Alergias, preferências ou informações relevantes..."
          rows={3}
          {...register("observacoes")}
        />
      </div>
    </LuxDrawer>
  );
}
