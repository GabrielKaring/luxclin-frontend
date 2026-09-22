"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button, ControlledSelect, Input, Label, LuxDrawer } from "@/shared/ui";
import {
  ROLE_LABELS,
  isOwner,
  toStaffRole,
  type AssignableRole,
  type StaffRole,
  type User,
} from "@/shared/types/user";
import {
  createUserSchema,
  updateUserSchema,
  type CreateUserSchema,
  type UpdateUserSchema,
} from "../schemas";
import { useCreateUser, useUpdateUser } from "../hooks/useUsers";
import { useMe } from "../hooks/useMe";

const ROLES: AssignableRole[] = ["admin", "professional", "receptionist"];

const CREATE_FORM_ID = "user-create-form";
const EDIT_FORM_ID = "user-edit-form";

function toRoleOptions(roles: readonly StaffRole[]) {
  return roles.map((role) => ({ value: role, label: ROLE_LABELS[role] }));
}

interface CreateModalProps {
  onClose: () => void;
}

interface EditModalProps {
  user: User;
  onClose: () => void;
}

export function CreateUserModal({ onClose }: Readonly<CreateModalProps>) {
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
          <Button type="submit" form={CREATE_FORM_ID} disabled={createMutation.isPending}>
            {createMutation.isPending ? "Enviando..." : "Enviar convite"}
          </Button>
        </>
      }
    >
      <form
        id={CREATE_FORM_ID}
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

export function EditUserModal({ user, onClose }: Readonly<EditModalProps>) {
  const updateMutation = useUpdateUser();
  const { data: me } = useMe();
  const actorIsOwner = isOwner(me?.data.roles);
  const targetIsOwner = isOwner(user.roles);
  const roleIsReadOnly = targetIsOwner && !actorIsOwner;
  const roleOptions: StaffRole[] = actorIsOwner
    ? ["owner", "admin", "professional", "receptionist"]
    : ["admin", "professional", "receptionist"];

  const form = useForm<UpdateUserSchema>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      name: user.name,
      role: toStaffRole(user.roles[0]),
      is_active: user.is_active,
    },
  });

  async function onSubmit(data: UpdateUserSchema) {
    try {
      await updateMutation.mutateAsync({ id: user.id, data });
      toast.success("Usuário atualizado com sucesso.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar usuário.");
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
          <Button type="submit" form={EDIT_FORM_ID} disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </>
      }
    >
      <form
        id={EDIT_FORM_ID}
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

        {roleIsReadOnly ? (
          <div className="space-y-1">
            <Label htmlFor="edit-role">Papel</Label>
            <Input
              id="edit-role"
              value={ROLE_LABELS.owner}
              readOnly
              disabled
              className="opacity-60 cursor-not-allowed"
            />
          </div>
        ) : (
          <ControlledSelect
            control={form.control}
            name="role"
            label="Papel"
            placeholder="Selecione o papel"
            options={toRoleOptions(roleOptions)}
          />
        )}

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="edit-is_active"
            className="h-4 w-4 rounded border-neutral-200"
            {...form.register("is_active")}
          />
          <Label htmlFor="edit-is_active">Usuário ativo</Label>
        </div>
      </form>
    </LuxDrawer>
  );
}
