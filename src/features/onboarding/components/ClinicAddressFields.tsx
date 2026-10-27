import { Controller, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui";
import { maskZipCode } from "@/shared/lib/zip-code";
import type { OnboardingClinicSchema } from "../schemas";
import { STATES } from "../lib/states";
import { StepField } from "./StepField";

interface ClinicAddressFieldsProps {
  register: UseFormRegister<OnboardingClinicSchema>;
  control: Control<OnboardingClinicSchema>;
  errors: FieldErrors<OnboardingClinicSchema>;
}

export function ClinicAddressFields({
  register,
  control,
  errors,
}: Readonly<ClinicAddressFieldsProps>) {
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StepField label="CEP" htmlFor="zip_code" error={errors.zip_code?.message}>
          {(fieldProps) => (
            <Controller
              control={control}
              name="zip_code"
              render={({ field }) => (
                <Input
                  {...field}
                  {...fieldProps}
                  inputMode="numeric"
                  value={field.value ?? ""}
                  placeholder="00000-000"
                  onChange={(event) => field.onChange(maskZipCode(event.target.value))}
                />
              )}
            />
          )}
        </StepField>

        <StepField
          label="Logradouro"
          htmlFor="street"
          error={errors.street?.message}
          className="sm:col-span-2"
        >
          {(fieldProps) => (
            <Input {...fieldProps} placeholder="Ex: Rua das Flores" {...register("street")} />
          )}
        </StepField>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StepField label="Número" htmlFor="number" error={errors.number?.message}>
          {(fieldProps) => <Input {...fieldProps} placeholder="Ex: 120" {...register("number")} />}
        </StepField>

        <StepField
          label="Complemento"
          htmlFor="complement"
          error={errors.complement?.message}
          className="sm:col-span-2"
        >
          {(fieldProps) => (
            <Input {...fieldProps} placeholder="Opcional" {...register("complement")} />
          )}
        </StepField>
      </div>

      <StepField label="Bairro" htmlFor="district" error={errors.district?.message}>
        {(fieldProps) => (
          <Input {...fieldProps} placeholder="Ex: Centro" {...register("district")} />
        )}
      </StepField>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StepField
          label="Cidade"
          htmlFor="city"
          error={errors.city?.message}
          className="sm:col-span-2"
        >
          {(fieldProps) => <Input {...fieldProps} placeholder="Ex: Curitiba" {...register("city")} />}
        </StepField>

        <StepField label="Estado" htmlFor="state" error={errors.state?.message}>
          {(fieldProps) => (
            <Controller
              control={control}
              name="state"
              render={({ field }) => (
                <Select value={field.value ?? ""} onValueChange={field.onChange}>
                  <SelectTrigger {...fieldProps} ref={field.ref}>
                    <SelectValue placeholder="UF" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATES.map((state) => (
                      <SelectItem key={state} value={state}>
                        {state}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          )}
        </StepField>
      </div>
    </>
  );
}
