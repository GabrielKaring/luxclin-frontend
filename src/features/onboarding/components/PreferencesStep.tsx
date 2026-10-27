"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Checkbox,
  FormAlert,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import {
  CLINIC_TIMEZONES,
  DEFAULT_CLINIC_TIMEZONE,
  TIME_OPTIONS,
} from "@/shared/lib/clinic-schedule";
import { useHydrated } from "@/shared/hooks/useHydrated";
import {
  onboardingPreferencesSchema,
  type OnboardingPreferencesSchema,
} from "../schemas";
import { useOnboardingStep } from "../hooks/useOnboardingStep";
import { applyStepErrors } from "../lib/stepErrors";
import { StepField } from "./StepField";

const RENDERED_FIELDS = ["timezone", "opening_time", "closing_time"] as const;

export function PreferencesStep() {
  const { save, isSaving } = useOnboardingStep<OnboardingPreferencesSchema>("preferences");
  const hydrated = useHydrated();
  const [generalError, setGeneralError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OnboardingPreferencesSchema>({
    resolver: zodResolver(onboardingPreferencesSchema),
    defaultValues: {
      timezone: DEFAULT_CLINIC_TIMEZONE,
      opening_time: "",
      closing_time: "",
      uses_commission: false,
    },
  });

  function onSubmit(data: OnboardingPreferencesSchema) {
    setGeneralError(null);
    save(data, {
      onError: (stepError) =>
        setGeneralError(applyStepErrors(stepError, setError, RENDERED_FIELDS)),
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} method="post" className="space-y-4" noValidate>
      <div className="space-y-1">
        <h2 className="text-h3">Preferências</h2>
        <p className="text-body-sm text-neutral-600">
          A janela de funcionamento vale para todos os dias. O ajuste por dia da semana fica
          nas configurações.
        </p>
      </div>

      <StepField label="Fuso horário" htmlFor="timezone" error={errors.timezone?.message}>
        {(fieldProps) => (
          <Controller
            control={control}
            name="timezone"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger {...fieldProps} ref={field.ref}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CLINIC_TIMEZONES.map((timezone) => (
                    <SelectItem key={timezone.value} value={timezone.value}>
                      {timezone.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        )}
      </StepField>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StepField label="Abre às" htmlFor="opening_time" error={errors.opening_time?.message}>
          {(fieldProps) => (
            <Controller
              control={control}
              name="opening_time"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger {...fieldProps} ref={field.ref}>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIME_OPTIONS.map((time) => (
                      <SelectItem key={time} value={time}>
                        {time}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          )}
        </StepField>

        <StepField label="Fecha às" htmlFor="closing_time" error={errors.closing_time?.message}>
          {(fieldProps) => (
            <Controller
              control={control}
              name="closing_time"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger {...fieldProps} ref={field.ref}>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIME_OPTIONS.map((time) => (
                      <SelectItem key={time} value={time}>
                        {time}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          )}
        </StepField>
      </div>

      <div className="flex items-start gap-2 rounded-md bg-neutral-50 px-3 py-3">
        <Controller
          control={control}
          name="uses_commission"
          render={({ field }) => (
            <Checkbox
              id="uses_commission"
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
          )}
        />
        <div className="space-y-0.5">
          <Label htmlFor="uses_commission">A clínica trabalha com comissão</Label>
          <p className="text-caption">
            Habilita o cálculo de comissão dos profissionais no módulo financeiro.
          </p>
        </div>
      </div>

      {generalError && <FormAlert>{generalError}</FormAlert>}

      <Button type="submit" className="w-full" disabled={!hydrated || isSaving}>
        {isSaving ? "Salvando..." : "Concluir cadastro"}
      </Button>
    </form>
  );
}
