"use client";

import { useEffect } from "react";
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
import { maskPhone } from "@/shared/lib/phone";
import type { Client } from "@/shared/types/client";
import { clientSchema, ageFrom, type ClientSchema } from "../schemas";
import { useCreateClient, useUpdateClient } from "../hooks/useClients";
import { FormField as Field } from "./FormField";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  client?: Client;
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
    reset,
    formState: { errors },
  } = useForm<ClientSchema>({
    resolver: zodResolver(clientSchema),
    defaultValues: defaultsFrom(client),
  });

  // Re-sincroniza os campos ao abrir (ou ao trocar o cliente editado) e evita
  // que valores digitados persistam entre aberturas do drawer de criação.
  useEffect(() => {
    if (open) reset(defaultsFrom(client));
  }, [open, client, reset]);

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

      <Field label="Nome completo *" htmlFor="full_name" error={errors.full_name?.message}>
        <Input id="full_name" placeholder="Ex: Maria Silva" {...register("full_name")} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="CPF *" htmlFor="cpf" error={errors.cpf?.message}>
          <Controller
            control={control}
            name="cpf"
            render={({ field }) => (
              <Input
                id="cpf"
                placeholder="000.000.000-00"
                value={field.value ?? ""}
                onChange={(e) => field.onChange(maskCpf(e.target.value))}
                disabled={isEdit}
                readOnly={isEdit}
              />
            )}
          />
        </Field>
        <Field label="Data de nascimento *" htmlFor="birth_date" error={errors.birth_date?.message}>
          <Input id="birth_date" type="date" {...register("birth_date")} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Telefone *" htmlFor="phone" error={errors.phone?.message}>
          <Controller
            control={control}
            name="phone"
            render={({ field }) => (
              <Input
                id="phone"
                placeholder="(00) 00000-0000"
                value={field.value ?? ""}
                onChange={(e) => field.onChange(maskPhone(e.target.value))}
              />
            )}
          />
        </Field>
        <Field label="Gênero *" htmlFor="gender" error={errors.gender?.message}>
          <Controller
            control={control}
            name="gender"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="gender">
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

      <Field label="E-mail" htmlFor="email" error={errors.email?.message}>
        <Input
          id="email"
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
          <Field
            label="Nome do responsável *"
            htmlFor="guardian_name"
            error={errors.guardian_name?.message}
          >
            <Input id="guardian_name" placeholder="Ex: João Silva" {...register("guardian_name")} />
          </Field>
          <Field
            label="CPF do responsável *"
            htmlFor="guardian_cpf"
            error={errors.guardian_cpf?.message}
          >
            <Controller
              control={control}
              name="guardian_cpf"
              render={({ field }) => (
                <Input
                  id="guardian_cpf"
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
      <Field label="Notas" htmlFor="notes" error={errors.notes?.message}>
        <Textarea
          id="notes"
          rows={3}
          placeholder="Alergias, preferências ou informações relevantes..."
          {...register("notes")}
        />
      </Field>
    </LuxDrawer>
  );
}
