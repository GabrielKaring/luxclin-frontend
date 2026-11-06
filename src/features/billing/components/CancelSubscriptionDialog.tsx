"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useIsMutating } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FormAlert,
  Label,
  NativeSelect,
  Textarea,
} from "@/shared/ui";
import { CANCEL_MESSAGES, useCancelSubscription } from "../hooks/useCancelSubscription";
import { billingActionMessage } from "../lib/apiError";
import { billingDate } from "../lib/format";
import {
  CANCELLATION_REASON_LABELS,
  cancelSubscriptionSchema,
  type CancelSubscriptionValues,
} from "../schemas";

const REASON_OPTIONS = Object.entries(CANCELLATION_REASON_LABELS);

interface CancelSubscriptionFormProps {
  periodEnd: string | null;
  onDone: () => void;
}

function CancelSubscriptionForm({ periodEnd, onDone }: Readonly<CancelSubscriptionFormProps>) {
  const timeZone = useClinicTimezone();
  const cancel = useCancelSubscription();
  const form = useForm<CancelSubscriptionValues>({
    resolver: zodResolver(cancelSubscriptionSchema),
    defaultValues: { comment: "" },
  });
  const { errors } = form.formState;
  const accessUntil = billingDate(periodEnd, timeZone);

  function submit(values: CancelSubscriptionValues) {
    cancel.mutate(values, { onSuccess: onDone });
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(submit)} className="space-y-4">
      <div className="text-body-sm space-y-1 text-neutral-800">
        <p className="font-semibold">
          {accessUntil
            ? `Você mantém o acesso até ${accessUntil}.`
            : "Você mantém o acesso até o fim do período pago."}
        </p>
        <p>Exporte os dados de que a clínica precisa antes dessa data.</p>
        <p>Não há reembolso proporcional no plano mensal.</p>
      </div>

      <div className="space-y-1">
        <Label htmlFor="cancel-subscription-reason">Motivo do cancelamento</Label>
        <NativeSelect
          id="cancel-subscription-reason"
          aria-invalid={errors.reason ? true : undefined}
          {...form.register("reason")}
        >
          <option value="">Selecione o motivo</option>
          {REASON_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
        {errors.reason?.message && (
          <p className="text-body-sm text-danger-fg">{errors.reason.message}</p>
        )}
      </div>

      <div className="space-y-1">
        <Label htmlFor="cancel-subscription-comment">Comentário (opcional)</Label>
        <Textarea
          id="cancel-subscription-comment"
          rows={3}
          maxLength={1000}
          aria-invalid={errors.comment ? true : undefined}
          {...form.register("comment")}
        />
        {errors.comment?.message && (
          <p className="text-body-sm text-danger-fg">{errors.comment.message}</p>
        )}
      </div>

      {cancel.isError && (
        <FormAlert>{billingActionMessage(cancel.error, CANCEL_MESSAGES.fallback)}</FormAlert>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone} disabled={cancel.isPending}>
          Voltar
        </Button>
        <Button
          type="submit"
          variant="destructive"
          disabled={cancel.isPending}
        >
          {cancel.isPending ? "Cancelando…" : "Cancelar assinatura"}
        </Button>
      </div>
    </form>
  );
}

interface CancelSubscriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  periodEnd: string | null;
}

export function CancelSubscriptionDialog({
  open,
  onOpenChange,
  periodEnd,
}: Readonly<CancelSubscriptionDialogProps>) {
  const pending = useIsMutating({ mutationKey: ["billing-subscription", "cancel"] }) > 0;

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar assinatura</DialogTitle>
          <DialogDescription>
            A assinatura deixa de ser renovada no fim do período pago.
          </DialogDescription>
        </DialogHeader>
        <CancelSubscriptionForm periodEnd={periodEnd} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
