"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Label, LuxDrawer, LuxSuggestInput } from "@/shared/ui";
import type { Professional } from "@/shared/types/professional";
import {
  createProfessionalSchema,
  editProfessionalSchema,
  type ProfessionalSchema,
} from "../schemas";
import { useActiveProcedures } from "@/shared/hooks/useActiveProcedures";
import {
  showProfessionalFieldErrors,
  useCreateProfessional,
  useUpdateProfessional,
} from "../hooks/useProfessionalMutations";
import { ProcedureMultiSelect } from "./ProcedureMultiSelect";
import { ProfessionalRoleField } from "./ProfessionalRoleField";

const FORM_ID = "professional-form";

interface ProfessionalFormDrawerProps {
  professional?: Professional;
  jobTitleSuggestions: readonly string[];
  onClose: () => void;
}

function FieldError({ message }: Readonly<{ message?: string }>) {
  return message ? <p className="text-body-sm text-danger-fg">{message}</p> : null;
}

export function ProfessionalFormDrawer({
  professional,
  jobTitleSuggestions,
  onClose,
}: Readonly<ProfessionalFormDrawerProps>) {
  const isEditing = !!professional;
  const createProfessional = useCreateProfessional();
  const updateProfessional = useUpdateProfessional();
  const procedures = useActiveProcedures();

  const form = useForm<ProfessionalSchema>({
    resolver: zodResolver(isEditing ? editProfessionalSchema : createProfessionalSchema),
    defaultValues: {
      name: professional?.name ?? "",
      email: professional?.email ?? "",
      job_title: professional?.job_title ?? "",
      council_registration: professional?.council_registration ?? "",
      procedure_ids: professional?.procedure_ids ?? [],
      role: "professional",
    },
  });
  const missingJobTitle = isEditing && !professional.job_title?.trim();

  async function onSubmit(data: ProfessionalSchema) {
    try {
      if (isEditing) {
        await updateProfessional.mutateAsync({ id: professional.id, data });
      } else {
        await createProfessional.mutateAsync(data);
      }
      onClose();
    } catch (error) {
      showProfessionalFieldErrors(error, form.setError);
    }
  }

  const isPending = createProfessional.isPending || updateProfessional.isPending;
  const submitLabel = isEditing ? "Salvar" : "Cadastrar";
  const errors = form.formState.errors;

  return (
    <LuxDrawer
      open
      onOpenChange={(open) => !open && !isPending && onClose()}
      title={isEditing ? "Editar profissional" : "Novo profissional"}
      subtitle={
        isEditing
          ? "Os procedimentos marcados definem as especialidades exibidas no card."
          : "O profissional recebe um convite por e-mail para definir a senha de acesso."
      }
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={isPending}>
            Cancelar
          </Button>
          <Button type="submit" form={FORM_ID} disabled={isPending}>
            {isPending ? "Salvando..." : submitLabel}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-col gap-3.5"
      >
        <div className="space-y-1">
          <Label htmlFor="professional-name">Nome completo *</Label>
          <Input
            id="professional-name"
            placeholder="Ex: Dra. Letícia Rocha"
            aria-invalid={!!errors.name}
            {...form.register("name")}
          />
          <FieldError message={errors.name?.message} />
        </div>

        <div className="space-y-1">
          <Label htmlFor="professional-email">E-mail *</Label>
          <Input
            id="professional-email"
            type="email"
            placeholder="profissional@email.com"
            readOnly={isEditing}
            aria-readonly={isEditing}
            aria-invalid={!!errors.email}
            className={isEditing ? "bg-neutral-50 text-neutral-600" : undefined}
            {...form.register("email")}
          />
          {isEditing && (
            <p className="text-caption text-neutral-600">O e-mail de acesso não pode ser alterado.</p>
          )}
          <FieldError message={errors.email?.message} />
        </div>

        {!isEditing && <ProfessionalRoleField control={form.control} error={errors.role?.message} />}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="professional-job-title">Função *</Label>
            <Controller
              control={form.control}
              name="job_title"
              render={({ field }) => (
                <LuxSuggestInput
                  id="professional-job-title"
                  name={field.name}
                  value={field.value}
                  onValueChange={field.onChange}
                  onBlur={field.onBlur}
                  suggestions={jobTitleSuggestions}
                  placeholder="Ex: Esteticista"
                  aria-invalid={!!errors.job_title}
                  aria-describedby={missingJobTitle ? "professional-job-title-hint" : undefined}
                />
              )}
            />
            {missingJobTitle && !errors.job_title && (
              <p id="professional-job-title-hint" className="text-caption text-neutral-600">
                Informe a função para salvar o perfil.
              </p>
            )}
            <FieldError message={errors.job_title?.message} />
          </div>

          <div className="space-y-1">
            <Label htmlFor="professional-registration">Registro profissional</Label>
            <Input
              id="professional-registration"
              placeholder="CRM / CRBM / CREFITO"
              aria-invalid={!!errors.council_registration}
              {...form.register("council_registration")}
            />
            <FieldError message={errors.council_registration?.message} />
          </div>
        </div>

        <ProcedureMultiSelect
          options={procedures.data}
          loadFailed={procedures.isError}
          isRetrying={procedures.isFetching}
          onRetry={() => procedures.refetch()}
          selected={form.watch("procedure_ids")}
          onChange={(ids) =>
            form.setValue("procedure_ids", ids, { shouldDirty: true, shouldValidate: true })
          }
          error={errors.procedure_ids?.message}
        />
      </form>
    </LuxDrawer>
  );
}
