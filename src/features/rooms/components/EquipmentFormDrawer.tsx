"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Label, LuxDrawer } from "@/shared/ui";
import type { Equipment } from "@/shared/types/equipment";
import {
  createEquipmentSchema,
  updateEquipmentSchema,
  type CreateEquipmentSchema,
  type UpdateEquipmentSchema,
} from "../schemas";
import { useRoomOptions } from "@/shared/api/lookups";
import { useCreateEquipment, useUpdateEquipment } from "../hooks/useEquipment";

const FORM_ID = "equipment-form";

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
    <LuxDrawer
      open
      onOpenChange={(open) => !open && onClose()}
      title={isEditing ? "Editar equipamento" : "Novo equipamento"}
      subtitle="Informe o equipamento e, se ele ficar fixo, a sala onde está."
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending}>
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} disabled={isPending}>
            {isPending ? "Salvando..." : isEditing ? "Salvar" : "Criar equipamento"}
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
          <Label htmlFor="eq-name">Nome *</Label>
          <Input id="eq-name" placeholder="Ex: Laser CO2, Maca" {...form.register("name")} />
          {form.formState.errors.name && (
            <p className="text-body-sm text-danger-fg">{form.formState.errors.name.message}</p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="eq-model">Modelo</Label>
          <Input id="eq-model" placeholder="Ex: XL-2000" {...form.register("model")} />
        </div>

        <div className="space-y-1">
          <Label htmlFor="eq-serial">Número de série</Label>
          <Input
            id="eq-serial"
            placeholder="Ex: SN-1234-ABCD"
            {...form.register("serial_number")}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="eq-room">Sala (opcional)</Label>
          <select
            id="eq-room"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-body-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
      </form>
    </LuxDrawer>
  );
}
