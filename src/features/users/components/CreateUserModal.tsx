"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button, ControlledSelect, Input, Label, LuxDrawer } from "@/shared/ui";
import type { AssignableRole } from "@/shared/types/user";
import { createUserSchema, type CreateUserSchema } from "../schemas";
import { useCreateUser } from "../hooks/useUsers";
import { toRoleOptions } from "../lib/roles";

const ROLES: AssignableRole[] = ["admin", "professional", "receptionist"];

const FORM_ID = "user-create-form";

interface Props {
  onClose: () => void;
}

export function CreateUserModal({ onClose }: Readonly<Props>) {
  const createMutation = useCreateUser();
  const form = useForm<CreateUserSchema>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: "", email: "", role: "professional" },
  });

  async function onSubmit(data: CreateUserSchema) {
    try {
      await createMutation.mutateAsync(data);
      toast.success("Convite enviado com sucesso.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar usuário.");
    }
  }

  return (
    <LuxDrawer
      open
      onOpenChange={(open) => !open && onClose()}
      title="Convidar usuário"
      subtitle="O convite chega por e-mail; o papel pode ser ajustado depois."
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={createMutation.isPending}
          >
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} disabled={createMutation.isPending}>
            {createMutation.isPending ? "Enviando..." : "Enviar convite"}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-3.5"
      >
        <div className="space-y-1">
          <Label htmlFor="name">Nome</Label>
          <Input id="name" placeholder="Nome completo" {...form.register("name")} />
          {form.formState.errors.name && (
            <p className="text-body-sm text-danger-fg">{form.formState.errors.name.message}</p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            placeholder="colaborador@clinica.com"
            {...form.register("email")}
          />
          {form.formState.errors.email && (
            <p className="text-body-sm text-danger-fg">{form.formState.errors.email.message}</p>
          )}
        </div>

        <ControlledSelect
          control={form.control}
          name="role"
          label="Papel"
          placeholder="Selecione o papel"
          options={toRoleOptions(ROLES)}
        />
      </form>
    </LuxDrawer>
  );
}
