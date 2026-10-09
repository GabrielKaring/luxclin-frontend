"use client";

import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { Building2, Mail, UserRound } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { EXTERNAL_LINK_PROPS, PRIVACY_URL, TERMS_URL } from "@/shared/lib/legalLinks";
import { Button, Checkbox, FormAlert, Label } from "@/shared/ui";
import type { RegisterClinicSchema } from "../schemas";
import { AuthPanelHeader } from "./AuthPanelHeader";
import { RegisterTextField } from "./RegisterTextField";
import { TooManyAttemptsNotice } from "./TooManyAttemptsNotice";

export const REGISTER_FAILURE_MESSAGE =
  "Não foi possível concluir o cadastro agora. Tente novamente em instantes.";

export type RegisterFormFailure = "throttled" | "general";

const TERMS_LINK =
  "font-semibold text-primary-600 underline-offset-4 hover:text-primary-800 hover:underline";

interface RegisterClinicFormProps {
  form: UseFormReturn<RegisterClinicSchema>;
  onSubmit: (data: RegisterClinicSchema) => void;
  onInvalid: () => void;
  pending: boolean;
  failure: RegisterFormFailure | null;
  waitSeconds: number;
}

export function RegisterClinicForm({
  form,
  onSubmit,
  onInvalid,
  pending,
  failure,
  waitSeconds,
}: Readonly<RegisterClinicFormProps>) {
  const hydrated = useHydrated();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = form;
  const [clinicName, ownerName, email] = useWatch({
    control,
    name: ["clinicName", "ownerName", "email"],
  });

  return (
    <section className="flex flex-col gap-7">
      <AuthPanelHeader
        eyebrow="Criar conta"
        title="Cadastre sua clínica"
        lead="Leva menos de um minuto. Enviaremos um link para você definir sua senha."
      />

      <form
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        method="post"
        className="flex flex-col gap-4.5"
        noValidate
      >
        <RegisterTextField
          icon={Building2}
          id="clinicName"
          label="Nome da clínica"
          type="text"
          autoComplete="organization"
          placeholder="Ex.: Clínica Aurora Estética"
          length={clinicName.trim().length}
          error={errors.clinicName?.message}
          {...register("clinicName")}
        />

        <RegisterTextField
          icon={UserRound}
          id="ownerName"
          label="Seu nome"
          type="text"
          autoComplete="name"
          placeholder="Nome completo do responsável"
          length={ownerName.trim().length}
          error={errors.ownerName?.message}
          {...register("ownerName")}
        />

        <RegisterTextField
          icon={Mail}
          id="email"
          label="E-mail profissional"
          type="email"
          autoComplete="email"
          placeholder="voce@suaclinica.com.br"
          length={email.trim().length}
          hint="Será o seu login e o endereço para avisos da conta."
          error={errors.email?.message}
          {...register("email")}
        />

        <div className="space-y-2">
          <div className="flex items-start gap-2.5">
            <Controller
              control={control}
              name="termsAccepted"
              render={({ field }) => (
                <Checkbox
                  id="termsAccepted"
                  ref={field.ref}
                  name={field.name}
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                  onBlur={field.onBlur}
                  disabled={!hydrated}
                  aria-invalid={!!errors.termsAccepted}
                  aria-describedby={errors.termsAccepted ? "termsAccepted-error" : undefined}
                  className="mt-0.5"
                />
              )}
            />
            <Label htmlFor="termsAccepted" className="text-body-sm font-normal text-neutral-600">
              <span>
                Li e aceito os{" "}
                <a
                  href={TERMS_URL}
                  {...EXTERNAL_LINK_PROPS}
                  aria-describedby="terms-new-tab-hint"
                  className={TERMS_LINK}
                >
                  Termos de uso
                </a>{" "}
                e a{" "}
                <a
                  href={PRIVACY_URL}
                  {...EXTERNAL_LINK_PROPS}
                  aria-describedby="terms-new-tab-hint"
                  className={TERMS_LINK}
                >
                  Política de privacidade
                </a>
                .
              </span>
            </Label>
            <span id="terms-new-tab-hint" hidden>
              Abre em nova aba
            </span>
          </div>
          {errors.termsAccepted && (
            <p id="termsAccepted-error" role="alert" className="text-body-sm text-danger-fg">
              {errors.termsAccepted.message}
            </p>
          )}
        </div>

        {failure === "throttled" && <TooManyAttemptsNotice waitSeconds={waitSeconds} />}

        {failure === "general" && <FormAlert>{REGISTER_FAILURE_MESSAGE}</FormAlert>}

        <Button
          type="submit"
          size="lg"
          className="text-body w-full"
          disabled={!hydrated || pending || waitSeconds > 0}
        >
          {pending ? "Criando conta..." : "Criar conta"}
        </Button>
      </form>
    </section>
  );
}
