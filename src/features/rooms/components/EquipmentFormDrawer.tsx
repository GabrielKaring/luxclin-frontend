"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, ControlledSelect, Input, Label, LuxDrawer } from "@/shared/ui";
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
    } catch {}
  }

  const isPending = createEquipment.isPending || updateEquipment.isPending;
  const submitLabel = isEditing ? "Salvar" : "Criar equipamento";
  const roomOptions = (rooms ?? [])
    .filter((r) => r.is_active)
    .map((r) => ({ value: r.id, label: r.name }));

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
            {isPending ? "Salvando..." : submitLabel}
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

        <ControlledSelect
          control={form.control}
          name="room_id"
          label="Sala (opcional)"
          emptyLabel="Portátil (sem sala fixa)"
          fallbackLabel={equipment?.room?.name}
          options={roomOptions}
        />
      </form>
    </LuxDrawer>
  );
}
