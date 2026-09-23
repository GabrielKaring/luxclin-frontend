"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, Input, Label, NativeSelect } from "@/shared/ui";
import type { ClientAlert } from "@/shared/types/client-alert";
import { CLIENT_ALERT_TYPES, clientAlertSchema, type ClientAlertSchema } from "../schemas";
import { ALERT_FIELDS, useSaveClientAlert } from "../hooks/useClientAlerts";

interface ClientAlertFormProps {
  patientId: string;
  alert?: ClientAlert;
  onDone: () => void;
}

export function ClientAlertForm({ patientId, alert, onDone }: Readonly<ClientAlertFormProps>) {
  const hydrated = useHydrated();
  const save = useSaveClientAlert(patientId);
  const form = useForm<ClientAlertSchema>({
    resolver: zodResolver(clientAlertSchema),
    defaultValues: { type: alert?.type ?? "allergy", description: alert?.description ?? "" },
  });

  const prefix = alert ? `client-alert-${alert.id}` : "client-alert-new";

  function submit(values: ClientAlertSchema) {
    save.mutate(
      { id: alert?.id, ...values },
      {
        onSuccess: onDone,
        onError: (error) => {
          for (const field of ALERT_FIELDS) {
            const message = error.fields[field];
            if (message) form.setError(field, { message });
          }
        },
      },
    );
  }

  const { errors } = form.formState;
  const submitLabel = alert ? "Salvar alerta" : "Adicionar alerta";

  return (
    <form method="post" noValidate onSubmit={form.handleSubmit(submit)} className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor={`${prefix}-type`}>Tipo</Label>
        <NativeSelect id={`${prefix}-type`} {...form.register("type")}>
          {CLIENT_ALERT_TYPES.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))}
        </NativeSelect>
        {errors.type?.message && <p className="text-body-sm text-danger-fg">{errors.type.message}</p>}
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${prefix}-description`}>Descrição</Label>
        <Input
          id={`${prefix}-description`}
          placeholder="Ex.: alergia a ácido glicólico"
          {...form.register("description")}
        />
        {errors.description?.message && (
          <p className="text-body-sm text-danger-fg">{errors.description.message}</p>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={save.isPending}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={!hydrated || save.isPending}>
          {save.isPending ? "Salvando..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
