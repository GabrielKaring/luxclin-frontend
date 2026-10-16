"use client";

import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { IdCard, Mail, Phone, UserRound } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { maskCpf } from "@/shared/lib/cpf";
import { maskPhone } from "@/shared/lib/phone";
import { Button, FormAlert } from "@/shared/ui";
import type { RegisterPatientSchema } from "../schemas";
import { AuthPanelHeader } from "./AuthPanelHeader";
import { REGISTER_FAILURE_MESSAGE, type RegisterFormFailure } from "./RegisterClinicForm";
import { RegisterTextField } from "./RegisterTextField";
import { TooManyAttemptsNotice } from "./TooManyAttemptsNotice";

interface PatientRegistrationFormProps {
  form: UseFormReturn<RegisterPatientSchema>;
  onSubmit: (data: RegisterPatientSchema) => void;
  onInvalid: () => void;
  pending: boolean;
  failure: RegisterFormFailure | null;
  waitSeconds: number;
}

export function PatientRegistrationForm({
  form,
  onSubmit,
  onInvalid,
  pending,
  failure,
  waitSeconds,
}: Readonly<PatientRegistrationFormProps>) {
  const hydrated = useHydrated();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = form;
  const [name, email] = useWatch({ control, name: ["name", "email"] });

  return (
    <section className="flex flex-col gap-7">
      <AuthPanelHeader
        eyebrow="Cadastro de paciente"
        title="Crie seu acesso ao portal"
        lead="Informe seus dados. Enviaremos um link para você confirmar o e-mail e definir sua senha."
      />

      <form
        onSubmit={handleSubmit(onSubmit, onInvalid)}
        method="post"
        className="flex flex-col gap-4.5"
        noValidate
      >
        <RegisterTextField
          icon={UserRound}
          id="name"
          label="Nome completo"
          type="text"
          autoComplete="name"
          placeholder="Como está no seu documento"
          length={name.trim().length}
          error={errors.name?.message}
          {...register("name")}
        />

        <RegisterTextField
          icon={Mail}
          id="email"
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder="voce@email.com.br"
          length={email.trim().length}
          hint="Será o seu login no portal do paciente."
          error={errors.email?.message}
          {...register("email")}
        />

        <Controller
          control={control}
          name="cpf"
          render={({ field }) => (
            <RegisterTextField
              {...field}
              icon={IdCard}
              id="cpf"
              label="CPF"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="000.000.000-00"
              length={field.value.length}
              error={errors.cpf?.message}
              onChange={(event) => field.onChange(maskCpf(event.target.value))}
            />
          )}
        />

        <Controller
          control={control}
          name="phone"
          render={({ field }) => (
            <RegisterTextField
              {...field}
              icon={Phone}
              id="phone"
              label="Telefone (opcional)"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(00) 00000-0000"
              length={field.value.length}
              error={errors.phone?.message}
              onChange={(event) => field.onChange(maskPhone(event.target.value))}
            />
          )}
        />

        {failure === "throttled" && <TooManyAttemptsNotice waitSeconds={waitSeconds} />}

        {failure === "general" && <FormAlert>{REGISTER_FAILURE_MESSAGE}</FormAlert>}

        <Button
          type="submit"
          size="lg"
          className="text-body w-full"
          disabled={!hydrated || pending || waitSeconds > 0}
        >
          {pending ? "Enviando..." : "Criar acesso"}
        </Button>
      </form>
    </section>
  );
}
