"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Label } from "@/shared/ui";
import { createProcedureSchema, type CreateProcedureSchema } from "../schemas";
import { useCreateProcedure } from "../hooks/useProcedures";

interface Props {
  onClose: () => void;
}

export function ProcedureFormDrawer({ onClose }: Readonly<Props>) {
  const createProcedure = useCreateProcedure();

  const form = useForm<CreateProcedureSchema>({
    resolver: zodResolver(createProcedureSchema),
    defaultValues: {
      name: "",
      description: "",
      duration_minutes: 60,
      price: 0,
      commission_type: "percentage",
      commission_value: 0,
      available_online: false,
    },
  });

  async function onSubmit(data: CreateProcedureSchema) {
    try {
      await createProcedure.mutateAsync(data);
      onClose();
    } catch {
      // Error already handled by mutation onError/toast; keeps drawer open on failure.
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay data-slot="overlay" className="fixed inset-0 bg-black/40 z-40" />
        <Dialog.Content data-slot="sheet-content" data-side="right" className="fixed right-0 top-0 z-50 h-full w-full max-w-md bg-white shadow-xl flex flex-col">
          <div className="flex items-center justify-between border-b border-neutral-200 px-6 py-4">
            <Dialog.Title className="text-h2">
              Novo procedimento
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-neutral-600 hover:text-neutral-800 text-xl leading-none"
                aria-label="Fechar"
              >
                ×
              </button>
            </Dialog.Close>
          </div>

          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col flex-1 overflow-y-auto"
          >
            <div className="flex-1 space-y-5 px-6 py-6">
              <div className="space-y-1">
                <Label htmlFor="proc-name">Nome *</Label>
                <Input
                  id="proc-name"
                  placeholder="Ex: Limpeza de pele"
                  {...form.register("name")}
                />
                {form.formState.errors.name && (
                  <p className="text-sm text-danger-fg">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="proc-desc">Descrição</Label>
                <textarea
                  id="proc-desc"
                  rows={3}
                  placeholder="Descrição do procedimento..."
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                  {...form.register("description")}
                />
                {form.formState.errors.description && (
                  <p className="text-sm text-danger-fg">
                    {form.formState.errors.description.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="proc-duration">Duração (min) *</Label>
                  <Input
                    id="proc-duration"
                    type="number"
                    min={5}
                    {...form.register("duration_minutes")}
                  />
                  {form.formState.errors.duration_minutes && (
                    <p className="text-sm text-danger-fg">
                      {form.formState.errors.duration_minutes.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="proc-price">Preço (R$) *</Label>
                  <Input
                    id="proc-price"
                    type="number"
                    min={0}
                    step="0.01"
                    {...form.register("price")}
                  />
                  {form.formState.errors.price && (
                    <p className="text-sm text-danger-fg">
                      {form.formState.errors.price.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor="proc-commission-type">Tipo de comissão</Label>
                  <select
                    id="proc-commission-type"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    {...form.register("commission_type")}
                  >
                    <option value="percentage">Percentual (%)</option>
                    <option value="fixed">Valor fixo (R$)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="proc-commission-value">Valor comissão</Label>
                  <Input
                    id="proc-commission-value"
                    type="number"
                    min={0}
                    step="0.01"
                    {...form.register("commission_value")}
                  />
                  {form.formState.errors.commission_value && (
                    <p className="text-sm text-danger-fg">
                      {form.formState.errors.commission_value.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="proc-online"
                  className="h-4 w-4 rounded border-input"
                  {...form.register("available_online")}
                />
                <Label htmlFor="proc-online">
                  Disponível para agendamento online
                </Label>
              </div>
            </div>

            <div className="border-t border-neutral-200 px-6 py-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={createProcedure.isPending}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={createProcedure.isPending}>
                {createProcedure.isPending
                  ? "Salvando..."
                  : "Criar procedimento"}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
