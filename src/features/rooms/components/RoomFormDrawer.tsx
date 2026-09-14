"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Label } from "@/shared/ui";
import type { Room } from "@/shared/types/room";
import {
  createRoomSchema,
  updateRoomSchema,
  type CreateRoomSchema,
  type UpdateRoomSchema,
} from "../schemas";
import { useCreateRoom, useUpdateRoom } from "../hooks/useRooms";

interface Props {
  room?: Room;
  onClose: () => void;
}

export function RoomFormDrawer({ room, onClose }: Readonly<Props>) {
  const isEditing = !!room;
  const createRoom = useCreateRoom();
  const updateRoom = useUpdateRoom();

  const form = useForm<CreateRoomSchema>({
    resolver: zodResolver(isEditing ? updateRoomSchema : createRoomSchema),
    defaultValues: {
      name: room?.name ?? "",
      capacity: room?.capacity ?? 1,
    },
  });

  async function onSubmit(data: CreateRoomSchema | UpdateRoomSchema) {
    try {
      if (isEditing) {
        await updateRoom.mutateAsync({ id: room.id, data });
      } else {
        await createRoom.mutateAsync(data as CreateRoomSchema);
      }
      onClose();
    } catch {
      // Error already handled by mutation onError/toast; keeps drawer open on failure.
    }
  }

  const isPending = createRoom.isPending || updateRoom.isPending;

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40" />
        <Dialog.Content className="fixed right-0 top-0 z-50 h-full w-full max-w-md bg-white shadow-xl flex flex-col">
          <div className="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
            <Dialog.Title className="text-h2">
              {isEditing ? "Editar Sala" : "Nova Sala"}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="text-neutral-600 hover:text-neutral-800 text-xl leading-none" aria-label="Fechar">
                ×
              </button>
            </Dialog.Close>
          </div>

          <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col flex-1 overflow-y-auto">
            <div className="flex-1 space-y-5 px-6 py-6">
              <div className="space-y-1">
                <Label htmlFor="room-name">Nome *</Label>
                <Input id="room-name" placeholder="Ex: Sala 1, Consultório A" {...form.register("name")} />
                {form.formState.errors.name && (
                  <p className="text-sm text-danger-fg">{form.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="room-capacity">Capacidade *</Label>
                <Input
                  id="room-capacity"
                  type="number"
                  min={1}
                  placeholder="1"
                  {...form.register("capacity")}
                />
                {form.formState.errors.capacity && (
                  <p className="text-sm text-danger-fg">{form.formState.errors.capacity.message}</p>
                )}
              </div>
            </div>

            <div className="border-t border-neutral-200 px-6 py-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Salvando..." : isEditing ? "Salvar" : "Criar Sala"}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
