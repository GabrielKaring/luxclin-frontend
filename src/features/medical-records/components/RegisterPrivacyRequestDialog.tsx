"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useHydrated } from "@/shared/hooks/useHydrated";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Label,
  NativeSelect,
  Textarea,
} from "@/shared/ui";
import type { PrivacyRequestChannel, PrivacyRequestType } from "@/shared/types/privacyRequest";
import {
  PRIVACY_REQUEST_CHANNEL_LABELS,
  PRIVACY_REQUEST_TYPE_LABELS,
  registerPrivacyRequestSchema,
  type RegisterPrivacyRequestSchema,
} from "../schemas";
import {
  REGISTER_PRIVACY_REQUEST_FIELDS,
  useRegisterPrivacyRequest,
} from "../hooks/usePrivacyRequests";

const TYPE_OPTIONS = Object.entries(PRIVACY_REQUEST_TYPE_LABELS) as [PrivacyRequestType, string][];

const CHANNEL_OPTIONS = Object.entries(PRIVACY_REQUEST_CHANNEL_LABELS) as [
  PrivacyRequestChannel,
  string,
][];

interface Props {
  patientId: string;
  pendingTypes: readonly PrivacyRequestType[];
  onClose: () => void;
}

export function RegisterPrivacyRequestDialog({
  patientId,
  pendingTypes,
  onClose,
}: Readonly<Props>) {
  const hydrated = useHydrated();
  const register = useRegisterPrivacyRequest(patientId);
  const firstAvailable = TYPE_OPTIONS.find(([type]) => !pendingTypes.includes(type))?.[0];
  const form = useForm<RegisterPrivacyRequestSchema>({
    resolver: zodResolver(registerPrivacyRequestSchema),
    defaultValues: { type: firstAvailable, notes: "" },
  });
  const { errors } = form.formState;

  function submit(values: RegisterPrivacyRequestSchema) {
    register.mutate(values, {
      onSuccess: onClose,
      onError: (error) => {
        for (const field of REGISTER_PRIVACY_REQUEST_FIELDS) {
          const message = error.fields[field];
          if (message) form.setError(field, { message });
        }
      },
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !register.isPending && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar solicitação do paciente</DialogTitle>
          <DialogDescription>
            Registre o pedido de exportação ou exclusão que o paciente fez diretamente à clínica.
          </DialogDescription>
        </DialogHeader>

        <form method="post" noValidate onSubmit={form.handleSubmit(submit)} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="privacy-request-type">Tipo de solicitação</Label>
            <NativeSelect
              id="privacy-request-type"
              aria-invalid={errors.type ? true : undefined}
              aria-describedby={errors.type ? "privacy-request-type-error" : undefined}
              {...form.register("type")}
            >
              {TYPE_OPTIONS.map(([value, label]) => (
                <option key={value} value={value} disabled={pendingTypes.includes(value)}>
                  {label}
                </option>
              ))}
            </NativeSelect>
            {errors.type?.message && (
              <p
                id="privacy-request-type-error"
                role="alert"
                className="text-body-sm text-danger-fg"
              >
                {errors.type.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="privacy-request-channel">Canal do pedido</Label>
            <NativeSelect
              id="privacy-request-channel"
              aria-invalid={errors.channel ? true : undefined}
              aria-describedby={errors.channel ? "privacy-request-channel-error" : undefined}
              {...form.register("channel")}
            >
              <option value="">Selecione o canal</option>
              {CHANNEL_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
            {errors.channel?.message && (
              <p
                id="privacy-request-channel-error"
                role="alert"
                className="text-body-sm text-danger-fg"
              >
                {errors.channel.message}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="privacy-request-notes">Observação (opcional)</Label>
            <Textarea
              id="privacy-request-notes"
              rows={3}
              aria-invalid={errors.notes ? true : undefined}
              aria-describedby={errors.notes ? "privacy-request-notes-error" : undefined}
              {...form.register("notes")}
            />
            {errors.notes?.message && (
              <p
                id="privacy-request-notes-error"
                role="alert"
                className="text-body-sm text-danger-fg"
              >
                {errors.notes.message}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose} disabled={register.isPending}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!hydrated || register.isPending}>
              {register.isPending ? "Registrando..." : "Registrar solicitação"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
