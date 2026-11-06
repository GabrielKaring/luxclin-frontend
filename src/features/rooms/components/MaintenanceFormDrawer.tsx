"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEquipmentOptions } from "@/shared/api/lookups";
import { Button, Input, Label, LuxDrawer, NativeSelect, Textarea } from "@/shared/ui";
import { maintenanceSchema, type MaintenanceSchema } from "../schemas";
import { useScheduleMaintenance } from "../hooks/useMaintenanceWindows";
import { RoomSelect } from "./RoomSelect";

const FORM_ID = "maintenance-form";

const REVIEW_WARNING_ID = "maintenance-review-warning";

interface MaintenanceFormDrawerProps {
  onClose: () => void;
}

function FieldError({ message }: Readonly<{ message?: string }>) {
  return message ? <p className="text-body-sm text-danger-fg">{message}</p> : null;
}

export function MaintenanceFormDrawer({ onClose }: Readonly<MaintenanceFormDrawerProps>) {
  const schedule = useScheduleMaintenance();
  const equipment = useEquipmentOptions();

  const form = useForm<MaintenanceSchema>({
    resolver: zodResolver(maintenanceSchema),
    defaultValues: {
      maintainable_type: "room",
      maintainable_id: "",
      starts_at: "",
      ends_at: "",
      notes: "",
    },
  });

  const type = form.watch("maintainable_type");
  const errors = form.formState.errors;

  async function onSubmit(data: MaintenanceSchema) {
    const succeeded = await schedule.mutateAsync(data).then(
      () => true,
      () => false,
    );
    if (succeeded) onClose();
  }

  return (
    <LuxDrawer
      open
      onOpenChange={(open) => !open && onClose()}
      title="Agendar manutenção"
      subtitle="Durante o período, o recurso não aceita novos agendamentos."
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={schedule.isPending}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            aria-describedby={REVIEW_WARNING_ID}
            disabled={schedule.isPending}
          >
            {schedule.isPending ? "Agendando..." : "Agendar manutenção"}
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
          <Label htmlFor="maintenance-type">Tipo de recurso *</Label>
          <NativeSelect
            id="maintenance-type"
            {...form.register("maintainable_type", {
              onChange: () => form.setValue("maintainable_id", ""),
            })}
          >
            <option value="room">Sala</option>
            <option value="equipment">Equipamento</option>
          </NativeSelect>
        </div>

        {type === "room" ? (
          <RoomSelect
            control={form.control}
            name="maintainable_id"
            label="Sala *"
            placeholder="Selecione"
            error={errors.maintainable_id?.message}
          />
        ) : (
          <div className="space-y-1">
            <Label htmlFor="maintenance-resource">Equipamento *</Label>
            <NativeSelect id="maintenance-resource" {...form.register("maintainable_id")}>
              <option value="">Selecione</option>
              {(equipment.data ?? []).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </NativeSelect>
            <FieldError message={errors.maintainable_id?.message} />
          </div>
        )}

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="maintenance-starts">Início *</Label>
            <Input id="maintenance-starts" type="datetime-local" {...form.register("starts_at")} />
            <FieldError message={errors.starts_at?.message} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="maintenance-ends">Fim *</Label>
            <Input id="maintenance-ends" type="datetime-local" {...form.register("ends_at")} />
            <FieldError message={errors.ends_at?.message} />
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="maintenance-notes">Observação</Label>
          <Textarea
            id="maintenance-notes"
            rows={3}
            placeholder="Ex: troca do filtro do laser"
            {...form.register("notes")}
          />
          <FieldError message={errors.notes?.message} />
        </div>

        <p id={REVIEW_WARNING_ID} className="text-body-sm font-medium text-warning-fg">
          {type === "room"
            ? "Os agendamentos desta sala no período irão para revisão."
            : "Os agendamentos com este equipamento no período irão para revisão."}
        </p>
      </form>
    </LuxDrawer>
  );
}
