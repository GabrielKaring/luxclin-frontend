"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input } from "@/shared/ui";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { PASSWORD_HINT } from "@/shared/lib/password";
import {
  onboardingPasswordSchema,
  type OnboardingPasswordSchema,
} from "../schemas";
import { useOnboardingStep } from "../hooks/useOnboardingStep";
import { applyStepErrors } from "../lib/stepErrors";
import { StepField } from "./StepField";

const RENDERED_FIELDS = ["password", "password_confirmation"] as const;

export function PasswordStep() {
  const { save, isSaving } = useOnboardingStep<OnboardingPasswordSchema>("password");
  const hydrated = useHydrated();
  const [generalError, setGeneralError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OnboardingPasswordSchema>({
    resolver: zodResolver(onboardingPasswordSchema),
    defaultValues: { password: "", password_confirmation: "" },
  });

  function onSubmit(data: OnboardingPasswordSchema) {
    setGeneralError(null);
    save(data, {
      onError: (stepError) => setGeneralError(applyStepErrors(stepError, setError, RENDERED_FIELDS)),
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} method="post" className="space-y-4" noValidate>
      <div className="space-y-1">
        <h2 className="text-h3">Defina sua senha</h2>
        <p className="text-body-sm text-neutral-600">
          É com ela que você vai entrar na Luxclin daqui em diante.
        </p>
      </div>

      <StepField label="Senha" htmlFor="password" error={errors.password?.message}>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          aria-describedby="password-hint"
          {...register("password")}
        />
        <p id="password-hint" className="text-body-sm text-neutral-600">
          {PASSWORD_HINT}
        </p>
      </StepField>

      <StepField
        label="Confirmar senha"
        htmlFor="password_confirmation"
        error={errors.password_confirmation?.message}
      >
        <Input
          id="password_confirmation"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          {...register("password_confirmation")}
        />
      </StepField>

      {generalError && <p className="text-body-sm text-danger-fg">{generalError}</p>}

      <Button type="submit" className="w-full" disabled={!hydrated || isSaving}>
        {isSaving ? "Salvando..." : "Continuar"}
      </Button>
    </form>
  );
}
