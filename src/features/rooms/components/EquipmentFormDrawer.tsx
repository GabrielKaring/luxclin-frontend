"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Label } from "@/shared/ui";
import type { Equipment } from "@/shared/types/equipment";
import {
  createEquipmentSchema,
  updateEquipmentSchema,
  type CreateEquipmentSchema,
  type UpdateEquipmentSchema,
} from "../schemas";
import { useRoomOptions } from "@/shared/api/lookups";
import { useCreateEquipment, useUpdateEquipment } from "../hooks/useEquipment";

interface Props {
  equipment?: Equipment;
  onClose: () => void;
}

export function EquipmentFormDrawer({ equipment, onClose }: Readonly<Props>) {
  const isEditing = !!equipment;
  const createEquipment = useCreateEquipment();
  const updateEquipment = useUpdateEquipment();
  const { data: rooms } = useRoomOptions();

  const form = useForm<CreateEquipmentSchema>({
    resolver: zodResolver(isEditing ? updateEquipmentSchema : createEquipmentSchema),
    defaultValues: {
      name: equipment?.name ?? "",
      model: equipment?.model ?? "",
      serial_number: equipment?.serial_number ?? "",
      room_id: equipment?.room_id ?? "",
    },
  });

  async function onSubmit(data: CreateEquipmentSchema | UpdateEquipmentSchema) {
    try {
      if (isEditing) {
        await updateEquipment.mutateAsync({ id: equipment.id, data });
      } else {
        await createEquipment.mutateAsync(data as CreateEquipmentSchema);
      }
      onClose();
    } catch {
      // Error already handled by mutation onError/toast; keeps drawer open on failure.
    }
  }

  const isPending = createEquipment.isPending || updateEquipment.isPending;
  const activeRooms = rooms?.filter((r) => r.is_active) ?? [];

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-40" />
        <Dialog.Content className="fixed right-0 top-0 z-50 h-full w-full max-w-md bg-white shadow-xl flex flex-col">
          <div className="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
            <Dialog.Title className="text-h2">
              {isEditing ? "Editar Equipamento" : "Novo Equipamento"}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button className="text-neutral-600 hover:text-neutral-800 text-xl leading-none" aria-label="Fechar">
                ×
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col flex-1 overflow-y-auto">
            <div className="flex-1 space-y-5 px-6 py-6">
              <div className="space-y-1">
                <Label htmlFor="eq-name">Nome *</Label>
                <Input id="eq-name" placeholder="Ex: Laser CO2, Maca" {...form.register("name")} />
                {form.formState.errors.name && (
                  <p className="text-sm text-danger-fg">{form.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="eq-model">Modelo</Label>
                <Input id="eq-model" placeholder="Ex: XL-2000" {...form.register("model")} />
              </div>

              <div className="space-y-1">
                <Label htmlFor="eq-serial">Número de Série</Label>
                <Input id="eq-serial" placeholder="Ex: SN-1234-ABCD" {...form.register("serial_number")} />
              </div>

              <div className="space-y-1">
                <Label htmlFor="eq-room">Sala (opcional)</Label>
                <select
                  id="eq-room"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...form.register("room_id")}
                >
                  <option value="">Portátil (sem sala fixa)</option>
                  {activeRooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="border-t border-neutral-200 px-6 py-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Salvando..." : isEditing ? "Salvar" : "Criar Equipamento"}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
