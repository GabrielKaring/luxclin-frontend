"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, MailCheck } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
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
import { forgotPasswordSchema, type ForgotPasswordSchema } from "../schemas";
import { useForgotPassword } from "../hooks/useForgotPassword";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const forgotPassword = useForgotPassword();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordSchema>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const hydrated = useHydrated();

  function onSubmit(data: ForgotPasswordSchema) {
    forgotPassword.mutate(data, { onSuccess: () => setSentTo(data.email) });
  }

  function backToForm() {
    forgotPassword.reset();
    setSentTo(null);
  }

  if (sentTo) {
    return (
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MailCheck className="size-5 text-accent-600" />
            Verifique seu e-mail
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <output className="block space-y-2">
            <p className="text-body-sm text-neutral-800">
              Se houver uma conta para <strong>{sentTo}</strong>, o link de redefinição acabou de
              ser enviado. O link vale por 15 minutos e só pode ser usado uma vez.
            </p>
            <p className="text-body-sm text-neutral-600">
              Não chegou? Confira a caixa de spam.
            </p>
          </output>
          <Button type="button" variant="outline" className="w-full" onClick={backToForm}>
            Usar outro e-mail
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link href="/login">Voltar para o login</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Esqueci minha senha</CardTitle>
        <CardDescription>
          Informe o e-mail da sua conta e enviaremos um link para você criar uma nova senha.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit(onSubmit, () => forgotPassword.reset())}
          method="post"
          className="space-y-4"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="seu@email.com"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email")}
            />
            {errors.email && (
              <p id="email-error" role="alert" className="text-body-sm text-danger-fg">
                {errors.email.message}
              </p>
            )}
          </div>

          {forgotPassword.error && (
            <p
              role="alert"
              className="text-body-sm flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              {forgotPassword.error.message}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={!hydrated || forgotPassword.isPending}>
            {forgotPassword.isPending ? "Enviando..." : "Enviar link"}
          </Button>

          <Button asChild variant="ghost" className="w-full">
            <Link href="/login">Voltar para o login</Link>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
