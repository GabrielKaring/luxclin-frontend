"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AlertTriangle, Clock } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { formatWait } from "@/shared/lib/throttle";
import { Button, Input, Label } from "@/shared/ui";
import { emailChangeSchema, type EmailChangeSchema } from "../schemas";
import { useRequestEmailChange } from "../hooks/useRequestEmailChange";
import { EmailChangeError, throttleSecondsOf } from "../lib/emailChange";

const FIELD_BY_API_KEY: Record<string, keyof EmailChangeSchema> = {
  email: "email",
  current_password: "currentPassword",
};

interface EmailChangeFormProps {
  hasPending: boolean | undefined;
  waitSeconds: number;
  throttled: boolean;
  onAttempt: () => void;
  onThrottled: (seconds: number) => void;
}

export function EmailChangeForm({
  hasPending,
  waitSeconds,
  throttled,
  onAttempt,
  onThrottled,
}: Readonly<EmailChangeFormProps>) {
  const [generalError, setGeneralError] = useState<string | null>(null);
  const hydrated = useHydrated();
  const requestChange = useRequestEmailChange();
  const isWaiting = waitSeconds > 0;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<EmailChangeSchema>({
    resolver: zodResolver(emailChangeSchema),
    defaultValues: { email: "", currentPassword: "" },
  });

  function onSubmit(data: EmailChangeSchema) {
    setGeneralError(null);
    onAttempt();

    requestChange.mutate(data, {
      onSuccess: (pendingEmail) => {
        reset();
        toast.success(`Enviamos um link de confirmação para ${pendingEmail ?? data.email}.`);
      },
      onError: (error) => {
        const seconds = throttleSecondsOf(error);

        if (seconds !== undefined) {
          onThrottled(seconds);
          return;
        }

        const fields = error instanceof EmailChangeError ? error.fields : {};
        let applied = 0;

        for (const [apiKey, message] of Object.entries(fields)) {
          const field = FIELD_BY_API_KEY[apiKey];
          if (!field) continue;

          setError(field, { message });
          applied += 1;
        }

        if (applied === 0) setGeneralError(error.message);
      },
    });
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit, () => setGeneralError(null))}
      method="post"
      className="space-y-4"
      noValidate
    >
      {hasPending !== undefined && (
        <p className="text-body-sm text-neutral-600">
          {hasPending
            ? "Pedir de novo troca o endereço pendente e invalida o link enviado antes."
            : "Enviamos um link para o endereço novo; a troca só vale depois que você clicar nele."}
        </p>
      )}

      <div className="space-y-2">
        <Label htmlFor="newEmail">Novo e-mail</Label>
        <Input
          id="newEmail"
          type="email"
          autoComplete="email"
          placeholder="seu@email.com"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "new-email-error" : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p id="new-email-error" role="alert" className="text-body-sm text-danger-fg">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="emailChangeCurrentPassword">Senha atual</Label>
        <Input
          id="emailChangeCurrentPassword"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••"
          aria-invalid={!!errors.currentPassword}
          aria-describedby={
            errors.currentPassword ? "email-change-current-password-error" : undefined
          }
          {...register("currentPassword")}
        />
        {errors.currentPassword && (
          <p
            id="email-change-current-password-error"
            role="alert"
            className="text-body-sm text-danger-fg"
          >
            {errors.currentPassword.message}
          </p>
        )}
      </div>

      {(isWaiting || throttled) && (
        <div
          role="alert"
          className="text-body-sm flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-warning-fg"
        >
          <Clock className="mt-0.5 size-4 shrink-0" />
          <div className="space-y-1">
            <p>Muitas tentativas seguidas. Aguarde para tentar de novo.</p>
            {isWaiting && (
              <p aria-live="off">Você poderá tentar novamente em {formatWait(waitSeconds)}.</p>
            )}
            <p aria-live="polite">{isWaiting ? "" : "Você já pode tentar novamente."}</p>
          </div>
        </div>
      )}

      {generalError && (
        <p
          role="alert"
          className="text-body-sm flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {generalError}
        </p>
      )}

      <Button
        type="submit"
        className="w-full sm:w-auto"
        disabled={!hydrated || requestChange.isPending || isWaiting}
      >
        {requestChange.isPending ? "Enviando…" : "Pedir troca de e-mail"}
      </Button>
    </form>
  );
}
