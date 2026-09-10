"use client";

import { useState } from "react";
import Link from "next/link";
import { unstable_rethrow, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AlertTriangle, LinkIcon } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { PASSWORD_HINT } from "@/shared/lib/password";
import {
  Button,
  Input,
  Label,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/shared/ui";
import { newPasswordSchema, type NewPasswordSchema } from "../schemas";
import { ResetPasswordError, useResetPassword } from "../hooks/useResetPassword";
import { signOutAction } from "../actions";

const MISSING_TOKEN_MESSAGE =
  "Este link está incompleto. Solicite uma nova redefinição de senha.";

const SIGN_OUT_FAILED_MESSAGE =
  "Sua senha foi redefinida, mas não conseguimos encerrar a sessão neste dispositivo. Recarregue a página para entrar com a nova senha.";

function submitLabel(signOutFailed: boolean, busy: boolean): string {
  if (signOutFailed) return "Senha redefinida";
  if (busy) return "Salvando...";

  return "Salvar nova senha";
}

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [deadLink, setDeadLink] = useState<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const resetPassword = useResetPassword();
  const hydrated = useHydrated();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NewPasswordSchema>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  function onSubmit(data: NewPasswordSchema) {
    setGeneralError(null);

    resetPassword.mutate(
      { token, ...data },
      {
        onSuccess: async () => {
          setCompleted(true);
          toast.success("Senha redefinida com sucesso. Entre com a nova senha.");

          try {
            await signOutAction();
          } catch (error) {
            unstable_rethrow(error);
            setSignOutFailed(true);
            setGeneralError(SIGN_OUT_FAILED_MESSAGE);
          }
        },
        onError: (error) => {
          const fields = error instanceof ResetPasswordError ? error.fields : {};

          if (fields.token) {
            setDeadLink(fields.token);
            return;
          }

          if (fields.password) {
            setError("password", { message: fields.password });
            return;
          }

          setGeneralError(error.message);
        },
      }
    );
  }

  if (!token || deadLink) {
    return (
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LinkIcon className="size-5 text-danger-fg" />
            Link não vale mais
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p role={deadLink ? "alert" : undefined} className="text-body-sm text-neutral-800">
            {deadLink ?? MISSING_TOKEN_MESSAGE}
          </p>
          <Button asChild className="w-full">
            <Link href="/forgot-password">Solicitar novo link</Link>
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link href="/login">Voltar para o login</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const busy = resetPassword.isPending || completed;

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Criar nova senha</CardTitle>
        <CardDescription>
          Escolha a senha que você vai usar para entrar na Luxclin daqui em diante.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit(onSubmit, () => setGeneralError(null))}
          method="post"
          className="space-y-4"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="password">Nova senha</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              aria-invalid={!!errors.password}
              aria-describedby={
                errors.password ? "password-hint password-error" : "password-hint"
              }
              {...register("password")}
            />
            <p id="password-hint" className="text-body-sm text-neutral-600">
              {PASSWORD_HINT}
            </p>
            {errors.password && (
              <p id="password-error" role="alert" className="text-body-sm text-danger-fg">
                {errors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirmar senha</Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              aria-invalid={!!errors.confirmPassword}
              aria-describedby={errors.confirmPassword ? "confirm-error" : undefined}
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p id="confirm-error" role="alert" className="text-body-sm text-danger-fg">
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

          <Button
            type="submit"
            className="w-full"
            disabled={!hydrated || busy}
          >
            {submitLabel(signOutFailed, busy)}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
