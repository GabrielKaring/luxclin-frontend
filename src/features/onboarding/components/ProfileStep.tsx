"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input } from "@/shared/ui";
import { maskCpf, onlyDigits } from "@/shared/lib/cpf";
import { maskPhone } from "@/shared/lib/phone";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { onboardingProfileSchema, type OnboardingProfileSchema } from "../schemas";
import { useOnboardingStep } from "../hooks/useOnboardingStep";
import { applyStepErrors } from "../lib/stepErrors";
import { StepField } from "./StepField";

const RENDERED_FIELDS = ["name", "cpf", "phone"] as const;

export function ProfileStep() {
  const { save, isSaving } = useOnboardingStep<OnboardingProfileSchema>("profile");
  const hydrated = useHydrated();
  const [generalError, setGeneralError] = useState<string | null>(null);
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OnboardingProfileSchema>({
    resolver: zodResolver(onboardingProfileSchema),
    defaultValues: { name: "", cpf: "", phone: "" },
  });

  function onSubmit(data: OnboardingProfileSchema) {
    setGeneralError(null);
    save(
      { ...data, cpf: onlyDigits(data.cpf) },
      { onError: (stepError) => setGeneralError(applyStepErrors(stepError, setError, RENDERED_FIELDS)) },
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} method="post" className="space-y-4" noValidate>
      <div className="space-y-1">
        <h2 className="text-h3">Seus dados</h2>
        <p className="text-body-sm text-neutral-600">
          É como você aparece para a equipe da clínica.
        </p>
      </div>

      <StepField label="Nome completo" htmlFor="name" error={errors.name?.message}>
        {(fieldProps) => (
          <Input {...fieldProps} placeholder="Ex: Maria Silva" {...register("name")} />
        )}
      </StepField>

      <StepField label="CPF" htmlFor="cpf" error={errors.cpf?.message}>
        {(fieldProps) => (
          <Controller
            control={control}
            name="cpf"
            render={({ field }) => (
              <Input
                {...field}
                {...fieldProps}
                inputMode="numeric"
                placeholder="000.000.000-00"
                value={field.value ?? ""}
                onChange={(event) => field.onChange(maskCpf(event.target.value))}
              />
            )}
          />
        )}
      </StepField>

      <StepField label="Telefone" htmlFor="phone" error={errors.phone?.message}>
        {(fieldProps) => (
          <Controller
            control={control}
            name="phone"
            render={({ field }) => (
              <Input
                {...field}
                {...fieldProps}
                inputMode="tel"
                placeholder="(00) 00000-0000"
                value={field.value ?? ""}
                onChange={(event) => field.onChange(maskPhone(event.target.value))}
              />
            )}
          />
        )}
      </StepField>

      {generalError && <p className="text-body-sm text-danger-fg">{generalError}</p>}

      <Button type="submit" className="w-full" disabled={!hydrated || isSaving}>
        {isSaving ? "Salvando..." : "Continuar"}
      </Button>
    </form>
  );
}
