import { Controller, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { Input } from "@/shared/ui";
import { maskCpf } from "@/shared/lib/cpf";
import type { ClientSchema } from "../schemas";
import { FormField as Field } from "./FormField";

interface GuardianFieldsProps {
  register: UseFormRegister<ClientSchema>;
  control: Control<ClientSchema>;
  errors: FieldErrors<ClientSchema>;
}

export function GuardianFields({ register, control, errors }: Readonly<GuardianFieldsProps>) {
  return (
    <div className="rounded-md border border-warning-border bg-warning-bg p-3 flex flex-col gap-3">
      <p className="text-caption font-semibold text-warning-fg">
        Paciente menor de idade — informe o responsável
      </p>
      <Field
        label="Nome do responsável *"
        htmlFor="guardian_name"
        error={errors.guardian_name?.message}
      >
        <Input id="guardian_name" placeholder="Ex: João Silva" {...register("guardian_name")} />
      </Field>
      <Field
        label="CPF do responsável *"
        htmlFor="guardian_cpf"
        error={errors.guardian_cpf?.message}
      >
        <Controller
          control={control}
          name="guardian_cpf"
          render={({ field }) => (
            <Input
              id="guardian_cpf"
              placeholder="000.000.000-00"
              value={field.value ?? ""}
              onChange={(e) => field.onChange(maskCpf(e.target.value))}
            />
          )}
        />
      </Field>
    </div>
  );
}
