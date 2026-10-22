"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, FormAlert, Input } from "@/shared/ui";
import { formatCnpj } from "@/shared/lib/cnpj";
import { maskPhone } from "@/shared/lib/phone";
import { useHydrated } from "@/shared/hooks/useHydrated";
import {
  onboardingClinicSchema,
  onboardingClinicWithRegisteredDocumentSchema,
  type OnboardingClinicSchema,
} from "../schemas";
import { useOnboardingStep } from "../hooks/useOnboardingStep";
import { applyStepErrors } from "../lib/stepErrors";
import { ClinicAddressFields } from "./ClinicAddressFields";
import { StepField } from "./StepField";

const RENDERED_FIELDS = [
  "legal_name",
  "document",
  "phone",
  "zip_code",
  "street",
  "number",
  "complement",
  "district",
  "city",
  "state",
] as const;

export function ClinicStep({ cnpj }: Readonly<{ cnpj: string | null }>) {
  const { save, isSaving } = useOnboardingStep<OnboardingClinicSchema>("clinic");
  const hydrated = useHydrated();
  const [generalError, setGeneralError] = useState<string | null>(null);
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<OnboardingClinicSchema>({
    resolver: zodResolver(
      cnpj ? onboardingClinicWithRegisteredDocumentSchema : onboardingClinicSchema,
    ),
    defaultValues: {
      legal_name: "",
      document: cnpj ?? "",
      phone: "",
      zip_code: "",
      street: "",
      number: "",
      complement: "",
      district: "",
      city: "",
      state: undefined,
    },
  });

  function onSubmit(data: OnboardingClinicSchema) {
    setGeneralError(null);
    save(cnpj ? { ...data, document: cnpj } : data, {
      onError: (stepError) => setGeneralError(applyStepErrors(stepError, setError, RENDERED_FIELDS)),
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} method="post" className="space-y-4" noValidate>
      <div className="space-y-1">
        <h2 className="text-h3">Sua clínica</h2>
        <p className="text-body-sm text-neutral-600">
          Os dados que aparecem em documentos e comunicações da clínica.
        </p>
      </div>

      <StepField label="Razão social" htmlFor="legal_name" error={errors.legal_name?.message}>
        {(fieldProps) => (
          <Input
            {...fieldProps}
            placeholder="Ex: Clínica Bem Estar LTDA"
            {...register("legal_name")}
          />
        )}
      </StepField>

      <StepField label="CNPJ" htmlFor="document" error={errors.document?.message}>
        {(fieldProps) =>
          cnpj ? (
            <Input
              {...fieldProps}
              className="lux-num bg-neutral-50"
              value={formatCnpj(cnpj)}
              readOnly
            />
          ) : (
            <Input
              {...fieldProps}
              className="lux-num"
              placeholder="00.000.000/0000-00"
              {...register("document")}
            />
          )
        }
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
                value={field.value ?? ""}
                placeholder="(00) 00000-0000"
                onChange={(event) => field.onChange(maskPhone(event.target.value))}
              />
            )}
          />
        )}
      </StepField>

      <ClinicAddressFields register={register} control={control} errors={errors} />

      {generalError && <FormAlert>{generalError}</FormAlert>}

      <Button type="submit" className="w-full" disabled={!hydrated || isSaving}>
        {isSaving ? "Salvando..." : "Continuar"}
      </Button>
    </form>
  );
}
