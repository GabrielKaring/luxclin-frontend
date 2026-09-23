"use client";

import { useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { PASSWORD_HINT } from "@/shared/lib/password";
import { cn } from "@/shared/lib/utils";
import { Button, CARD_FRAME, Input, Label } from "@/shared/ui";
import { changePasswordSchema, type ChangePasswordSchema } from "../schemas";
import { ChangePasswordError, useChangePassword } from "../hooks/useChangePassword";
import { signOutAction } from "../actions";

const SIGN_OUT_FAILED_MESSAGE =
  "Sua senha foi alterada, mas não conseguimos encerrar a sessão neste dispositivo. Recarregue a página para entrar com a nova senha.";

const FIELD_BY_API_KEY: Record<string, keyof ChangePasswordSchema> = {
  current_password: "currentPassword",
  password: "password",
  password_confirmation: "confirmPassword",
};

function submitLabel(signOutFailed: boolean, busy: boolean): string {
  if (signOutFailed) return "Senha alterada";
  if (busy) return "Salvando…";

  return "Salvar nova senha";
}

export function ChangePasswordForm() {
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const queryClient = useQueryClient();
  const changePassword = useChangePassword();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ChangePasswordSchema>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });

  function onSubmit(data: ChangePasswordSchema) {
    setGeneralError(null);

    changePassword.mutate(data, {
      onSuccess: async () => {
        setCompleted(true);
        await queryClient.cancelQueries();
        queryClient.clear();
        toast.success("Senha alterada com sucesso. Entre novamente com a nova senha.");

        try {
          await signOutAction();
        } catch (error) {
          unstable_rethrow(error);
          setSignOutFailed(true);
          setGeneralError(SIGN_OUT_FAILED_MESSAGE);
        }
      },
      onError: (error) => {
        const fields = error instanceof ChangePasswordError ? error.fields : {};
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

  const hydrated = useHydrated();
  const busy = changePassword.isPending || completed;

  return (
    <section className={cn(CARD_FRAME, "p-4")}>
      <h2 className="text-h3">Trocar minha senha</h2>
      <p className="text-body-sm mt-1 text-neutral-600">
        Ao salvar, você sai de todos os dispositivos e entra de novo com a senha nova.
      </p>

      <form
        onSubmit={handleSubmit(onSubmit, () => setGeneralError(null))}
        method="post"
        className="mt-4 space-y-4"
        noValidate
      >
        <div className="space-y-2">
          <Label htmlFor="currentPassword">Senha atual</Label>
          <Input
            id="currentPassword"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            aria-invalid={!!errors.currentPassword}
            aria-describedby={errors.currentPassword ? "current-password-error" : undefined}
            {...register("currentPassword")}
          />
          {errors.currentPassword && (
            <p id="current-password-error" role="alert" className="text-body-sm text-danger-fg">
              {errors.currentPassword.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="newPassword">Nova senha</Label>
          <Input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            aria-invalid={!!errors.password}
            aria-describedby={
              errors.password ? "new-password-hint new-password-error" : "new-password-hint"
            }
            {...register("password")}
          />
          <p id="new-password-hint" className="text-body-sm text-neutral-600">
            {PASSWORD_HINT}
          </p>
          {errors.password && (
            <p id="new-password-error" role="alert" className="text-body-sm text-danger-fg">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmNewPassword">Confirmar nova senha</Label>
          <Input
            id="confirmNewPassword"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            aria-invalid={!!errors.confirmPassword}
            aria-describedby={errors.confirmPassword ? "confirm-new-password-error" : undefined}
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p id="confirm-new-password-error" role="alert" className="text-body-sm text-danger-fg">
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        {generalError && (
          <p
            role="alert"
            className="text-body-sm flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            {generalError}
          </p>
        )}

        <Button type="submit" className="w-full sm:w-auto" disabled={!hydrated || busy}>
          {submitLabel(signOutFailed, busy)}
        </Button>
      </form>
    </section>
  );
}
