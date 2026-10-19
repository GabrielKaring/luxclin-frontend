"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, FormAlert, Label } from "@/shared/ui";
import { forgotPasswordSchema, type ForgotPasswordSchema } from "../schemas";
import { useForgotPassword } from "../hooks/useForgotPassword";
import { AuthPanelHeader } from "./AuthPanelHeader";
import { InputWithIcon } from "./InputWithIcon";
import { EmailSentPanel, SentAddress } from "./EmailSentPanel";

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
      <EmailSentPanel
        eyebrow="Redefinir senha"
        title="Confira seu e-mail"
        lead={
          <>
            Se houver uma conta para <SentAddress email={sentTo} />, o link de redefinição acabou
            de ser enviado.
          </>
        }
        noteTitle="O link vale por 15 minutos"
        note="Ele só pode ser usado uma vez. Não chegou? Confira a caixa de spam."
        actions={
          <Button type="button" variant="outline" onClick={backToForm}>
            Usar outro e-mail
          </Button>
        }
      />
    );
  }

  return (
    <section className="flex flex-col gap-7">
      <AuthPanelHeader
        eyebrow="Redefinir senha"
        title="Esqueci minha senha"
        lead="Informe o e-mail da sua conta e enviaremos um link para você criar uma nova senha."
      />

      <form
        onSubmit={handleSubmit(onSubmit, () => forgotPassword.reset())}
        method="post"
        className="flex flex-col gap-4.5"
        noValidate
      >
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <InputWithIcon
            icon={Mail}
            id="email"
            type="email"
            autoComplete="email"
            placeholder="voce@suaclinica.com.br"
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

        {forgotPassword.error && <FormAlert>{forgotPassword.error.message}</FormAlert>}

        <Button
          type="submit"
          size="lg"
          className="text-body w-full"
          disabled={!hydrated || forgotPassword.isPending}
        >
          {forgotPassword.isPending ? "Enviando..." : "Enviar link"}
        </Button>
      </form>
    </section>
  );
}
