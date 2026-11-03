"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { api, errorBody, NetworkError, parseApiError } from "@/shared/api";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { TOO_MANY_REQUESTS, UNPROCESSABLE_ENTITY } from "@/shared/lib/http-status";
import { PASSWORD_HINT } from "@/shared/lib/password";
import { retryAfterOrDefault, waitSuffix } from "@/shared/lib/throttle";
import { Button, Input, Label, Card, CardContent, CardHeader } from "@/shared/ui";
import { newPasswordSchema, type NewPasswordSchema } from "../schemas";

const EXPIRED_LINK_MESSAGE =
  "Este link venceu ou já foi usado. Peça a quem te convidou para reenviar o convite.";

export function SetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const email = searchParams.get("email") ?? "";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordSchema>({ resolver: zodResolver(newPasswordSchema) });
  const hydrated = useHydrated();

  async function onSubmit(data: NewPasswordSchema) {
    let response: Response;

    try {
      response = await api(
        "/api/proxy/api/v1/auth/set-password",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token,
            email,
            password: data.password,
            password_confirmation: data.confirmPassword,
          }),
        },
        false,
      );
    } catch (error) {
      toast.error(
        error instanceof NetworkError
          ? error.message
          : "Não foi possível definir a senha. Tente de novo.",
      );
      return;
    }

    if (response.status === TOO_MANY_REQUESTS) {
      toast.error(`Muitas tentativas. ${waitSuffix(retryAfterOrDefault(response))}`);
      return;
    }

    if (!response.ok) {
      const error = await errorBody(response);
      toast.error(
        response.status === UNPROCESSABLE_ENTITY && error.details?.token
          ? EXPIRED_LINK_MESSAGE
          : parseApiError(error, "Link inválido ou expirado."),
      );
      return;
    }

    toast.success("Senha definida com sucesso! Faça login.");
    router.push("/login");
  }

  if (!token || !email) {
    return (
      <Card className="w-full max-w-sm">
        <CardContent className="pt-6">
          <p className="text-body-sm text-danger-fg text-center">{EXPIRED_LINK_MESSAGE}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <h1 className="text-display">Definir senha</h1>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} method="post" className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="password">Nova senha</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? "password-hint password-error" : "password-hint"}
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
              aria-invalid={!!errors.confirmPassword}
              aria-describedby={errors.confirmPassword ? "confirm-password-error" : undefined}
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p id="confirm-password-error" role="alert" className="text-body-sm text-danger-fg">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={!hydrated || isSubmitting}>
            {isSubmitting ? "Salvando..." : "Ativar conta"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
