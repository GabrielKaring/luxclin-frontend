"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { notifyFieldSaveError } from "@/shared/api";
import { Button, Checkbox, Input, Label, LuxDrawer } from "@/shared/ui";
import {
  ASSIGNABLE_ROLES,
  STAFF_ROLES,
  isOwner,
  toStaffRole,
  type User,
} from "@/shared/types/user";
import { updateUserSchema, type UpdateUserSchema } from "../schemas";
import { showUserFieldErrors, updateUserPayload, useUpdateUser } from "../hooks/useUsers";
import { useMe } from "@/shared/hooks/useMe";
import { RoleProfileFields } from "./RoleProfileFields";

const FORM_ID = "user-edit-form";

interface Props {
  user: User;
  onClose: () => void;
}

export function EditUserModal({ user, onClose }: Readonly<Props>) {
  const updateMutation = useUpdateUser();
  const { data: me } = useMe();
  const actorIsOwner = isOwner(me?.data.roles);
  const targetIsOwner = isOwner(user.roles);
  const roleIsReadOnly = targetIsOwner && !actorIsOwner;
  const roleOptions = actorIsOwner ? STAFF_ROLES : ASSIGNABLE_ROLES;

  const form = useForm<UpdateUserSchema>({
    resolver: zodResolver(updateUserSchema(user.is_professional)),
    defaultValues: {
      name: user.name,
      role: toStaffRole(user.roles[0]),
      is_active: user.is_active,
      is_professional: false,
      job_title: "",
      council_registration: "",
      procedure_ids: [],
    },
  });

  async function onSubmit(data: UpdateUserSchema) {
    try {
      await updateMutation.mutateAsync({
        id: user.id,
        data: updateUserPayload(data, user.is_professional),
      });
      toast.success("Usuário atualizado com sucesso.");
      onClose();
    } catch (err) {
      showUserFieldErrors(err, form.setError);
      if (err instanceof Error) notifyFieldSaveError(err);
      else toast.error("Erro ao atualizar usuário.");
    }
  }

  return (
    <LuxDrawer
      open
      onOpenChange={(open) => !open && onClose()}
      title="Editar usuário"
      subtitle="O e-mail é a identidade de acesso e não muda por aqui."
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={updateMutation.isPending}
          >
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Salvando..." : "Salvar"}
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
          <Label htmlFor="edit-name">Nome</Label>
          <Input id="edit-name" placeholder="Nome completo" {...form.register("name")} />
          {form.formState.errors.name && (
            <p className="text-body-sm text-danger-fg">{form.formState.errors.name.message}</p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="edit-email">E-mail</Label>
          <Input
            id="edit-email"
            type="email"
            value={user.email}
            readOnly
            disabled
            className="opacity-60 cursor-not-allowed"
          />
        </div>

        <RoleProfileFields
          control={form.control}
          idPrefix="edit"
          roles={roleOptions}
          roleError={form.formState.errors.role?.message}
          roleReadOnly={roleIsReadOnly}
          hasProfile={user.is_professional}
        />

        <div className="flex items-center gap-3">
          <Controller
            control={form.control}
            name="is_active"
            render={({ field }) => (
              <Checkbox
                id="edit-is_active"
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
              />
            )}
          />
          <Label htmlFor="edit-is_active">Usuário ativo</Label>
        </div>
      </form>
    </LuxDrawer>
  );
}
