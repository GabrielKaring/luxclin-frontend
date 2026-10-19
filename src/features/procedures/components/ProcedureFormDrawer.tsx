"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Checkbox,
  ControlledSelect,
  Input,
  Label,
  LuxDrawer,
  Textarea,
} from "@/shared/ui";
import type { Procedure } from "@/shared/types/procedure";
import { useEquipmentOptions, useProfessionalOptions } from "@/shared/api/lookups";
import { NO_PROCEDURE_CATEGORY_LABEL, PROCEDURE_CATEGORY_OPTIONS } from "@/shared/lib/procedure-category";
import { procedureSchema, type ProcedureSchema } from "../schemas";
import {
  showProcedureFieldErrors,
  useCreateProcedure,
  useUpdateProcedure,
} from "../hooks/useProcedures";
import { ProcedureLinkPicker } from "./ProcedureLinkPicker";

const FORM_ID = "procedure-form";

const COMMISSION_TYPE_OPTIONS = [
  { value: "percentage", label: "Percentual (%)" },
  { value: "fixed", label: "Valor fixo (R$)" },
];

interface Props {
  procedure?: Procedure;
  onClose: () => void;
}

export function ProcedureFormDrawer({ procedure, onClose }: Readonly<Props>) {
  const isEditing = !!procedure;
  const createProcedure = useCreateProcedure();
  const updateProcedure = useUpdateProcedure();
  const { data: equipment = [], isSuccess: equipmentLoaded } = useEquipmentOptions();
  const { data: professionals = [], isSuccess: professionalsLoaded } = useProfessionalOptions();

  const form = useForm<ProcedureSchema>({
    resolver: zodResolver(procedureSchema),
    defaultValues: {
      name: procedure?.name ?? "",
      description: procedure?.description ?? "",
      category: procedure?.category ?? "",
      duration_minutes: procedure?.duration_minutes ?? 60,
      price: Number(procedure?.price ?? 0),
      commission_type: procedure?.commission_type ?? "percentage",
      commission_value: Number(procedure?.commission_value ?? 0),
      room_required: procedure?.room_required ?? false,
      available_online: procedure?.available_online ?? false,
      equipment_ids: procedure?.equipment?.map((item) => item.id) ?? [],
      professional_ids: procedure?.professionals?.map((item) => item.id) ?? [],
    },
  });

  async function onSubmit(data: ProcedureSchema) {
    try {
      if (isEditing) {
        await updateProcedure.mutateAsync({ id: procedure.id, data });
      } else {
        await createProcedure.mutateAsync(data);
      }
      onClose();
    } catch (error) {
      showProcedureFieldErrors(error, form.setError);
    }
  }

  const isPending = createProcedure.isPending || updateProcedure.isPending;
  const submitLabel = isEditing ? "Salvar" : "Criar procedimento";
  const errors = form.formState.errors;

  const linkedEquipment = procedure?.equipment ?? [];
  const linkedProfessionals = procedure?.professionals ?? [];

  return (
    <LuxDrawer
      open
      onOpenChange={(open) => !open && onClose()}
      title={isEditing ? "Editar procedimento" : "Novo procedimento"}
      subtitle="O procedimento alimenta a agenda, o preço cobrado e a comissão do profissional."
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
          <Label htmlFor="proc-name">Nome *</Label>
          <Input id="proc-name" placeholder="Ex: Limpeza de pele" {...form.register("name")} />
          {errors.name && <p className="text-body-sm text-danger-fg">{errors.name.message}</p>}
        </div>

        <div className="space-y-1">
          <Label htmlFor="proc-desc">Descrição</Label>
          <Textarea
            id="proc-desc"
            rows={3}
            placeholder="Descrição do procedimento..."
            {...form.register("description")}
          />
          {errors.description && (
            <p className="text-body-sm text-danger-fg">{errors.description.message}</p>
          )}
        </div>

        <ControlledSelect
          control={form.control}
          name="category"
          label="Categoria"
          options={PROCEDURE_CATEGORY_OPTIONS}
          emptyLabel={NO_PROCEDURE_CATEGORY_LABEL}
          error={errors.category?.message}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="proc-duration">Duração (min) *</Label>
            <Input
              id="proc-duration"
              type="number"
              min={15}
              max={480}
              {...form.register("duration_minutes")}
            />
            {errors.duration_minutes && (
              <p className="text-body-sm text-danger-fg">{errors.duration_minutes.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="proc-price">Preço (R$) *</Label>
            <Input id="proc-price" type="number" min={0} step="0.01" {...form.register("price")} />
            {errors.price && <p className="text-body-sm text-danger-fg">{errors.price.message}</p>}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <ControlledSelect
            control={form.control}
            name="commission_type"
            label="Tipo de comissão"
            placeholder="Selecione o tipo"
            options={COMMISSION_TYPE_OPTIONS}
          />

          <div className="space-y-1">
            <Label htmlFor="proc-commission-value">Valor comissão</Label>
            <Input
              id="proc-commission-value"
              type="number"
              min={0}
              step="0.01"
              {...form.register("commission_value")}
            />
            {errors.commission_value && (
              <p className="text-body-sm text-danger-fg">{errors.commission_value.message}</p>
            )}
          </div>
        </div>

        <ProcedureLinkPicker
          legend="Equipamentos necessários"
          emptyMessage="Nenhum equipamento ativo cadastrado."
          options={equipment}
          linked={linkedEquipment}
          catalogLoaded={equipmentLoaded}
          selected={form.watch("equipment_ids")}
          onToggle={(ids) => form.setValue("equipment_ids", ids, { shouldDirty: true })}
        />

        <ProcedureLinkPicker
          legend="Profissionais habilitados"
          emptyMessage="Nenhum profissional cadastrado."
          options={professionals}
          linked={linkedProfessionals}
          catalogLoaded={professionalsLoaded}
          selected={form.watch("professional_ids")}
          onToggle={(ids) => form.setValue("professional_ids", ids, { shouldDirty: true })}
        />

        <label className="flex items-center gap-3">
          <Checkbox
            checked={form.watch("room_required")}
            onCheckedChange={(checked) =>
              form.setValue("room_required", checked === true, { shouldDirty: true })
            }
          />
          <span className="text-body-sm">Exige sala dedicada</span>
        </label>

        <label className="flex items-center gap-3">
          <Checkbox
            checked={form.watch("available_online")}
            onCheckedChange={(checked) =>
              form.setValue("available_online", checked === true, { shouldDirty: true })
            }
          />
          <span className="text-body-sm">Disponível para agendamento online</span>
        </label>
      </form>
    </LuxDrawer>
  );
}
