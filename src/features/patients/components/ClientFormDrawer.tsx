"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus, Save } from "lucide-react";
import {
  LuxDrawer,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@/shared/ui";
import { maskCpf } from "@/shared/lib/cpf";
import type { Client } from "@/shared/types/client";
import { clientSchema, ageFrom, type ClientSchema } from "../schemas";
import { useCreateClient, useUpdateClient } from "../hooks/useClients";
import { FormField as Field } from "./FormField";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: Client;
}

function maskPhone(value: string): string {
  return value
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d)/, "$1-$2")
    .replace(/(\d{4})(\d)$/, "$1-$2");
}

function defaultsFrom(client?: Client): Partial<ClientSchema> {
  return {
    full_name: client?.full_name ?? "",
    cpf: client?.cpf ?? "",
    birth_date: client?.birth_date ?? "",
    phone: client?.phone ?? "",
    email: client?.email ?? "",
    gender: client?.gender ?? undefined,
    notes: client?.notes ?? "",
    guardian_name: client?.guardian_name ?? "",
    guardian_cpf: client?.guardian_cpf ?? "",
  };
}

export function ClientFormDrawer({ open, onOpenChange, client }: Props) {
  const isEdit = Boolean(client);
  const createClient = useCreateClient();
  const updateClient = useUpdateClient(client?.id ?? "");
  const mutation = isEdit ? updateClient : createClient;

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors },
  } = useForm<ClientSchema>({
    resolver: zodResolver(clientSchema),
    defaultValues: defaultsFrom(client),
  });

  const birthDate = watch("birth_date");
  const isMinor = Boolean(birthDate) && ageFrom(birthDate) < 18;

  async function onSubmit(data: ClientSchema) {
    try {
      await mutation.mutateAsync(data);
      onOpenChange(false);
    } catch {
      // Erro já tratado via toast no onError da mutation; mantém o drawer aberto.
    }
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Editar Cliente" : "Novo Cliente"}
      subtitle={
        isEdit
          ? "Atualize os dados cadastrais do cliente"
          : "Preencha os dados para cadastrar um novo cliente"
      }
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            Cancelar
          </Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={mutation.isPending}>
            {isEdit ? <Save className="size-4" /> : <UserPlus className="size-4" />}
            {mutation.isPending ? "Salvando..." : isEdit ? "Salvar alterações" : "Cadastrar cliente"}
          </Button>
        </>
      }
    >
      <p className="text-caption font-semibold text-neutral-500 uppercase tracking-wide">
        Dados Pessoais
      </p>

      <Field label="Nome completo *" error={errors.full_name?.message}>
        <Input placeholder="Ex: Maria Silva" {...register("full_name")} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="CPF *" error={errors.cpf?.message}>
          <Controller
            control={control}
            name="cpf"
            render={({ field }) => (
              <Input
                placeholder="000.000.000-00"
                value={field.value ?? ""}
                onChange={(e) => field.onChange(maskCpf(e.target.value))}
                disabled={isEdit}
                readOnly={isEdit}
              />
            )}
          />
        </Field>
        <Field label="Data de nascimento *" error={errors.birth_date?.message}>
          <Input type="date" {...register("birth_date")} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Telefone *" error={errors.phone?.message}>
          <Controller
            control={control}
            name="phone"
            render={({ field }) => (
              <Input
                placeholder="(00) 00000-0000"
                value={field.value ?? ""}
                onChange={(e) => field.onChange(maskPhone(e.target.value))}
              />
            )}
          />
        </Field>
        <Field label="Gênero *" error={errors.gender?.message}>
          <Controller
            control={control}
            name="gender"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecionar" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="female">Feminino</SelectItem>
                  <SelectItem value="male">Masculino</SelectItem>
                  <SelectItem value="other">Outro</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </Field>
      </div>

      <Field label="E-mail" error={errors.email?.message}>
        <Input
          type="email"
          placeholder="cliente@email.com"
          disabled={isEdit}
          readOnly={isEdit}
          {...register("email")}
        />
      </Field>

      {isMinor && (
        <div className="rounded-md border border-warning-border bg-warning-bg p-3 flex flex-col gap-3">
          <p className="text-caption font-semibold text-warning-fg">
            Cliente menor de idade — informe o responsável
          </p>
          <Field label="Nome do responsável *" error={errors.guardian_name?.message}>
            <Input placeholder="Ex: João Silva" {...register("guardian_name")} />
          </Field>
          <Field label="CPF do responsável *" error={errors.guardian_cpf?.message}>
            <Controller
              control={control}
              name="guardian_cpf"
              render={({ field }) => (
                <Input
                  placeholder="000.000.000-00"
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(maskCpf(e.target.value))}
                />
              )}
            />
          </Field>
        </div>
      )}

      <p className="text-caption font-semibold text-neutral-500 uppercase tracking-wide mt-1">
        Observações
      </p>
      <Field label="Notas" error={errors.notes?.message}>
        <Textarea
          rows={3}
          placeholder="Alergias, preferências ou informações relevantes..."
          {...register("notes")}
        />
      </Field>
    </LuxDrawer>
  );
}
