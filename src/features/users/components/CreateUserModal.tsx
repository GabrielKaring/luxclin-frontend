"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMe } from "@/shared/hooks/useMe";
import { ASSIGNABLE_ROLES, STAFF_ROLES, isOwner } from "@/shared/types/user";
import { Button, Input, Label, LuxDrawer } from "@/shared/ui";
import { createUserSchema, type CreateUserSchema } from "../schemas";
import { showUserFieldErrors, useCreateUser } from "../hooks/useUsers";
import { RoleProfileFields } from "./RoleProfileFields";

const FORM_ID = "user-create-form";

interface Props {
  onClose: () => void;
}

export function CreateUserModal({ onClose }: Readonly<Props>) {
  const createMutation = useCreateUser();
  const { data: me } = useMe();
  const form = useForm<CreateUserSchema>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: "",
      email: "",
      role: "professional",
      is_professional: false,
      job_title: "",
      council_registration: "",
      procedure_ids: [],
    },
  });

  async function onSubmit(data: CreateUserSchema) {
    try {
      await createMutation.mutateAsync(data);
      onClose();
    } catch (err) {
      showUserFieldErrors(err, form.setError);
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

        <RoleProfileFields
          control={form.control}
          idPrefix="user"
          roles={isOwner(me?.data.roles) ? STAFF_ROLES : ASSIGNABLE_ROLES}
          roleError={form.formState.errors.role?.message}
        />
      </form>
    </LuxDrawer>
  );
}
