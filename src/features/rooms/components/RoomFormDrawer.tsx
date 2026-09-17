"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Label, LuxDrawer } from "@/shared/ui";
import type { Room } from "@/shared/types/room";
import {
  createRoomSchema,
  updateRoomSchema,
  type CreateRoomSchema,
  type UpdateRoomSchema,
} from "../schemas";
import { useCreateRoom, useUpdateRoom } from "../hooks/useRooms";

const FORM_ID = "room-form";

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
    <LuxDrawer
      open
      onOpenChange={(open) => !open && onClose()}
      title={isEditing ? "Editar sala" : "Nova sala"}
      subtitle="Dê um nome que a equipe reconheça e informe quantas pessoas cabem."
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending}>
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} disabled={isPending}>
            {isPending ? "Salvando..." : isEditing ? "Salvar" : "Criar sala"}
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
          <Label htmlFor="room-name">Nome *</Label>
          <Input id="room-name" placeholder="Ex: Sala 1, Consultório A" {...form.register("name")} />
          {form.formState.errors.name && (
            <p className="text-body-sm text-danger-fg">{form.formState.errors.name.message}</p>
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
            <p className="text-body-sm text-danger-fg">{form.formState.errors.capacity.message}</p>
          )}
        </div>
      </form>
    </LuxDrawer>
  );
}
