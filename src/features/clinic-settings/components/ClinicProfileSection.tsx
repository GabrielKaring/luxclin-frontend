"use client";

import { useEffect } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { parseFieldErrors } from "@/shared/api";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { useCan } from "@/shared/providers/permissions-provider";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { useClinicSettings } from "@/shared/hooks/useClinicSettings";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import type { ClinicSettings } from "@/shared/types/clinic";
import { clinicProfileSchema, type ClinicProfileSchema } from "../schemas";
import { ClinicSettingsUpdateError, useUpdateClinicSettings } from "../hooks/useUpdateClinicSettings";

const FIELDS: ReadonlyArray<{
  name: FieldPath<ClinicProfileSchema>;
  label: string;
  type?: string;
  maxLength?: number;
}> = [
  { name: "name", label: "Nome fantasia *" },
  { name: "legal_name", label: "Razão social" },
  { name: "document", label: "CNPJ", maxLength: 20 },
  { name: "phone", label: "Telefone", maxLength: 20 },
  { name: "email", label: "E-mail", type: "email" },
  { name: "address.zip_code", label: "CEP", maxLength: 10 },
  { name: "address.street", label: "Logradouro" },
  { name: "address.number", label: "Número", maxLength: 20 },
  { name: "address.complement", label: "Complemento" },
  { name: "address.district", label: "Bairro" },
  { name: "address.city", label: "Cidade" },
  { name: "address.state", label: "UF", maxLength: 2 },
];

function toForm(data: ClinicSettings): ClinicProfileSchema {
  const address = data.address;

  return {
    name: data.name ?? "",
    legal_name: data.legal_name ?? "",
    document: data.document ?? "",
    email: data.email ?? "",
    phone: data.phone ?? "",
    address: {
      zip_code: address?.zip_code ?? "",
      street: address?.street ?? "",
      number: address?.number ?? "",
      complement: address?.complement ?? "",
      district: address?.district ?? "",
      city: address?.city ?? "",
      state: address?.state ?? "",
    },
  };
}

const orNull = (value: string | undefined) => value || null;

export function ClinicProfileSection() {
  const hydrated = useHydrated();
  const canManage = useCan("settings.manage-clinic");
  const { data, isPending, isError, isFetching, refetch } = useClinicSettings();
  const update = useUpdateClinicSettings();
  const showError = useMutationErrorToast("Não foi possível salvar os dados da clínica.");

  const form = useForm<ClinicProfileSchema>({ resolver: zodResolver(clinicProfileSchema) });
  const { reset, setError, formState } = form;
  const { isDirty } = formState;

  useEffect(() => {
    if (data && !isDirty) reset(toForm(data));
  }, [data, isDirty, reset]);

  async function onSubmit(values: ClinicProfileSchema) {
    if (!data) return;

    try {
      const saved = await update.mutateAsync({
        timezone: data.timezone,
        business_hours: data.business_hours,
        name: values.name,
        legal_name: orNull(values.legal_name),
        document: orNull(values.document),
        email: orNull(values.email),
        phone: orNull(values.phone),
        address: {
          zip_code: orNull(values.address.zip_code),
          street: orNull(values.address.street),
          number: orNull(values.address.number),
          complement: orNull(values.address.complement),
          district: orNull(values.address.district),
          city: orNull(values.address.city),
          state: orNull(values.address.state?.toUpperCase()),
        },
      });
      reset(toForm(saved));
      toast.success("Dados da clínica salvos.");
    } catch (err) {
      const fields = err instanceof ClinicSettingsUpdateError ? parseFieldErrors(err.body) : {};
      const known = Object.entries(fields).filter(([field]) =>
        FIELDS.some((candidate) => candidate.name === field),
      );

      if (known.length > 0) {
        known.forEach(([field, message]) =>
          setError(field as FieldPath<ClinicProfileSchema>, { message }),
        );
        return;
      }

      const fieldMessage = Object.values(fields)[0];
      if (fieldMessage) toast.error(fieldMessage);
      else showError(err);
    }
  }

  function fieldError(name: FieldPath<ClinicProfileSchema>): string | undefined {
    return form.getFieldState(name, formState).error?.message;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dados da clínica</CardTitle>
        <CardDescription>Estas informações aparecem em recibos e comunicações</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending && <LuxLinesSkeleton label="Carregando dados da clínica" />}

        {!isPending && isError && !data && (
          <LuxLoadFailed
            title="Não foi possível carregar os dados da clínica"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {data && (
          <form method="post" noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <fieldset disabled={!canManage} className="grid min-w-0 gap-4 sm:grid-cols-2">
              {FIELDS.map((field) => {
                const error = fieldError(field.name);

                return (
                  <div key={field.name} className="space-y-1">
                    <Label htmlFor={`clinic-${field.name}`}>{field.label}</Label>
                    <Input
                      id={`clinic-${field.name}`}
                      type={field.type}
                      maxLength={field.maxLength}
                      aria-invalid={error ? true : undefined}
                      {...form.register(field.name)}
                    />
                    {error && <p className="text-body-sm text-danger-fg">{error}</p>}
                  </div>
                );
              })}
            </fieldset>

            {canManage && (
              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  className="w-full sm:w-auto"
                  disabled={!hydrated || update.isPending}
                >
                  {update.isPending ? "Salvando…" : "Salvar alterações"}
                </Button>
              </div>
            )}
          </form>
        )}
      </CardContent>
    </Card>
  );
}
