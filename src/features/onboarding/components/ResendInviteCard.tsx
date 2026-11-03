"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link2Off, MailCheck } from "lucide-react";
import { Button, Input, Label, LuxEmptyState } from "@/shared/ui";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { resendInviteSchema, type ResendInviteSchema } from "../schemas";
import { useResendInvite } from "../hooks/useResendInvite";

export function ResendInviteCard() {
  const resend = useResendInvite();
  const hydrated = useHydrated();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResendInviteSchema>({ resolver: zodResolver(resendInviteSchema) });

  if (resend.isSuccess) {
    return (
      <LuxEmptyState
        icon={<MailCheck className="size-6" />}
        title="Pedido registrado"
        message="Se houver um cadastro pendente para este e-mail, enviamos um novo link. Confira a caixa de entrada e o spam."
      />
    );
  }

  return (
    <div className="space-y-4">
      <LuxEmptyState
        icon={<Link2Off className="size-6" />}
        title="Este link não vale mais"
        message="O convite vale por 24 horas e abre uma vez só. Informe o e-mail do cadastro para receber um novo."
      />

      <form
        onSubmit={handleSubmit((data) => resend.mutate(data))}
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
            {...register("email")}
          />
          {errors.email && (
            <p className="text-body-sm text-danger-fg">{errors.email.message}</p>
          )}
        </div>

        {resend.isError && (
          <p role="alert" className="text-body-sm text-danger-fg">{resend.error.message}</p>
        )}

        <Button type="submit" className="w-full" disabled={!hydrated || resend.isPending}>
          {resend.isPending ? "Enviando..." : "Enviar novo link"}
        </Button>
      </form>
    </div>
  );
}
