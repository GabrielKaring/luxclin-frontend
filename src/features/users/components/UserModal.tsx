"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button, Input, Label } from "@/shared/ui";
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
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-slot="overlay" className="fixed inset-0 bg-black/50 z-40" />
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
          <Dialog.Content data-slot="dialog-content" className="pointer-events-auto w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
          <Dialog.Title className="text-h2 mb-4">
            Convidar usuário
          </Dialog.Title>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="name">Nome</Label>
              <Input id="name" placeholder="Nome completo" {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="text-sm text-danger-fg">{form.formState.errors.name.message}</p>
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
                <p className="text-sm text-danger-fg">{form.formState.errors.email.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="role">Papel</Label>
              <select
                id="role"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...form.register("role")}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={createMutation.isPending}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Enviando..." : "Enviar convite"}
              </Button>
            </div>
          </form>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function EditUserModal({ user, onClose }: Readonly<EditModalProps>) {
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
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-slot="overlay" className="fixed inset-0 bg-black/50 z-40" />
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
          <Dialog.Content data-slot="dialog-content" className="pointer-events-auto w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
          <Dialog.Title className="text-h2 mb-4">
            Editar usuário
          </Dialog.Title>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="edit-name">Nome</Label>
              <Input id="edit-name" placeholder="Nome completo" {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="text-sm text-danger-fg">{form.formState.errors.name.message}</p>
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
            <div className="space-y-1">
              <Label htmlFor="edit-role">Papel</Label>
              {roleIsReadOnly ? (
                <Input
                  id="edit-role"
                  value={ROLE_LABELS.owner}
                  readOnly
                  disabled
                  className="opacity-60 cursor-not-allowed"
                />
              ) : (
                <select
                  id="edit-role"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...form.register("role")}
                >
                  {roleOptions.map((r) => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="edit-is_active"
                className="h-4 w-4 rounded border-input"
                {...form.register("is_active")}
              />
              <Label htmlFor="edit-is_active">Usuário ativo</Label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={updateMutation.isPending}>
                Cancelar
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Salvando..." : "Salvar"}
              </Button>
            </div>
          </form>
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
