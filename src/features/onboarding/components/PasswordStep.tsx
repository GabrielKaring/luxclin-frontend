"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Label } from "@/shared/ui";
import {
  onboardingPasswordSchema,
  type OnboardingPasswordSchema,
} from "../schemas";
import { useOnboardingStep } from "../hooks/useOnboardingStep";
import { applyStepErrors } from "../lib/stepErrors";

const RENDERED_FIELDS = ["password", "password_confirmation"] as const;

export function PasswordStep() {
  const { save, isSaving } = useOnboardingStep<OnboardingPasswordSchema>("password");
  const [generalError, setGeneralError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OnboardingPasswordSchema>({ resolver: zodResolver(onboardingPasswordSchema) });

  function onSubmit(data: OnboardingPasswordSchema) {
    setGeneralError(null);
    save(data, {
      onError: (stepError) => setGeneralError(applyStepErrors(stepError, setError, RENDERED_FIELDS)),
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-1">
        <h2 className="text-h3">Defina sua senha</h2>
        <p className="text-body-sm text-neutral-600">
          É com ela que você vai entrar na Luxclin daqui em diante.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Senha</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          {...register("password")}
        />
        {errors.password && (
          <p className="text-sm text-destructive">{errors.password.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password_confirmation">Confirmar senha</Label>
        <Input
          id="password_confirmation"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          {...register("password_confirmation")}
        />
        {errors.password_confirmation && (
          <p className="text-sm text-destructive">{errors.password_confirmation.message}</p>
        )}
      </div>

      {generalError && <p className="text-sm text-destructive">{generalError}</p>}

      <Button type="submit" className="w-full" disabled={isSaving}>
        {isSaving ? "Salvando..." : "Continuar"}
      </Button>
    </form>
  );
}
