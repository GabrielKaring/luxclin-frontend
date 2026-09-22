"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button, ControlledSelect, Input, Label, LuxDrawer } from "@/shared/ui";
import {
  ROLE_LABELS,
  isOwner,
  toStaffRole,
  type StaffRole,
  type User,
} from "@/shared/types/user";
import { updateUserSchema, type UpdateUserSchema } from "../schemas";
import { useUpdateUser } from "../hooks/useUsers";
import { useMe } from "../hooks/useMe";
import { toRoleOptions } from "../lib/roles";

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
  // Só um owner reatribui o papel de outro owner; para os demais o campo é
  // somente leitura, para não sugerir uma edição que o backend recusaria (403)
  // nem deturpar o papel exibido.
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
