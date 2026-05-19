"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button, Input, Label } from "@/shared/ui";
import { ROLE_LABELS, type UsuarioRole, type Usuario } from "@/shared/types/user";
import {
  createUsuarioSchema,
  updateUsuarioSchema,
  type CreateUsuarioSchema,
  type UpdateUsuarioSchema,
} from "../schemas";
import { useCreateUsuario, useUpdateUsuario } from "../hooks/useUsuarios";

const ROLES: UsuarioRole[] = ["admin", "professional", "receptionist"];

interface CreateModalProps {
  onClose: () => void;
}

interface EditModalProps {
  usuario: Usuario;
  onClose: () => void;
}

export function CreateUsuarioModal({ onClose }: CreateModalProps) {
  const createMutation = useCreateUsuario();
  const form = useForm<CreateUsuarioSchema>({
    resolver: zodResolver(createUsuarioSchema),
    defaultValues: { name: "", email: "", role: "professional" },
  });

  async function onSubmit(data: CreateUsuarioSchema) {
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
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-background p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold mb-4">
            Convidar Usuário
          </Dialog.Title>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="name">Nome</Label>
              <Input id="name" placeholder="Nome completo" {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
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
                <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>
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
                {createMutation.isPending ? "Enviando..." : "Enviar Convite"}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function EditUsuarioModal({ usuario, onClose }: EditModalProps) {
  const updateMutation = useUpdateUsuario();
  const form = useForm<UpdateUsuarioSchema>({
    resolver: zodResolver(updateUsuarioSchema),
    defaultValues: {
      name: usuario.name,
      role: (usuario.roles[0] as UsuarioRole) ?? "professional",
      is_active: usuario.is_active,
    },
  });

  async function onSubmit(data: UpdateUsuarioSchema) {
    try {
      await updateMutation.mutateAsync({ id: usuario.id, data });
      toast.success("Usuário atualizado com sucesso.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar usuário.");
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg bg-background p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold mb-4">
            Editar Usuário
          </Dialog.Title>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="edit-name">Nome</Label>
              <Input id="edit-name" placeholder="Nome completo" {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-email">E-mail</Label>
              <Input
                id="edit-email"
                type="email"
                value={usuario.email}
                readOnly
                disabled
                className="opacity-60 cursor-not-allowed"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-role">Papel</Label>
              <select
                id="edit-role"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...form.register("role")}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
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
      </Dialog.Portal>
    </Dialog.Root>
  );
}
