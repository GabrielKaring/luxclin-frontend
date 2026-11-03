"use client";

import { useEffect, useState } from "react";
import { FormProvider, useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ControlledSelect,
  LuxConflictBanner,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { parseFieldErrors } from "@/shared/api";
import { cn } from "@/shared/lib/utils";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { useCan } from "@/shared/providers/permissions-provider";
import { clinicSettingsSchema, type ClinicSettingsSchema } from "../schemas";
import { CLINIC_TIMEZONES } from "@/shared/lib/clinic-schedule";
import { WEEKDAYS } from "../lib/weekdays";
import { toFormDays, toPayloadDays } from "../lib/businessHours";
import { describeFlaggedDays } from "../lib/flaggedForReview";
import { HOURS_GRID_CLASS } from "../lib/styles";
import type { FlaggedForReviewDay } from "@/shared/types/clinic";
import { useClinicSettings } from "@/shared/hooks/useClinicSettings";
import {
  ClinicSettingsUpdateError,
  useUpdateClinicSettings,
} from "../hooks/useUpdateClinicSettings";
import { BusinessHourRow } from "./BusinessHourRow";

const RENDERED_FIELD = /^(timezone|business_hours(\.\d+\.(opening_time|closing_time))?)$/;

const TIMEZONE_OPTIONS = CLINIC_TIMEZONES.map(({ value, label }) => ({ value, label }));

export function BusinessHoursSection() {
  const { data: settings, isLoading, isError, isFetching, refetch } = useClinicSettings();
  const updateMutation = useUpdateClinicSettings();
  const showError = useMutationErrorToast();
  const hydrated = useHydrated();
  const canManage = useCan("settings.manage-clinic");

  const form = useForm<ClinicSettingsSchema>({
    resolver: zodResolver(clinicSettingsSchema),
    defaultValues: { business_hours: toFormDays(undefined) },
  });
  const { control, handleSubmit, reset, setError, formState } = form;
  const { isDirty } = formState;

  const [flagged, setFlagged] = useState<FlaggedForReviewDay[]>([]);

  useEffect(() => {
    if (settings && !isDirty) {
      reset({
        timezone: settings.timezone,
        business_hours: toFormDays(settings.business_hours),
      });
    }
  }, [settings, isDirty, reset]);

  async function onSubmit(data: ClinicSettingsSchema) {
    try {
      const saved = await updateMutation.mutateAsync({
        timezone: data.timezone,
        business_hours: toPayloadDays(data.business_hours),
      });
      reset({ timezone: saved.timezone, business_hours: toFormDays(saved.business_hours) });
      setFlagged(saved.flagged_for_review ?? []);
      toast.success("Dias de atendimento atualizados.");
    } catch (err) {
      if (err instanceof ClinicSettingsUpdateError) {
        const entries = Object.entries(parseFieldErrors(err.body));
        const onScreen = entries.filter(([field]) => RENDERED_FIELD.test(field));
        if (onScreen.length > 0) {
          onScreen.forEach(([field, message]) =>
            setError(field as FieldPath<ClinicSettingsSchema>, { message }),
          );
          return;
        }
        if (entries.length > 0) {
          toast.error(entries[0][1]);
          return;
        }
      }
      if (err instanceof Error) showError(err);
      else toast.error("Erro ao salvar os dias de atendimento.");
    }
  }

  const businessHoursError = formState.errors.business_hours;
  const gridMessage = businessHoursError?.message ?? businessHoursError?.root?.message;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dias e horários de atendimento</CardTitle>
        <CardDescription>
          Define, dia a dia, quando a clínica atende e o fuso usado na agenda.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading && <LuxLinesSkeleton label="Carregando os horários de funcionamento" rows={3} />}

        {!isLoading && isError && (
          <LuxLoadFailed
            title="Não foi possível carregar as configurações da clínica"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {!isLoading && !isError && (
          <FormProvider {...form}>
            <fieldset disabled={!canManage} className="min-w-0">
              <form onSubmit={handleSubmit(onSubmit)} method="post" className="space-y-6">
                <ControlledSelect
                  control={control}
                  name="timezone"
                  label="Fuso horário"
                  options={TIMEZONE_OPTIONS}
                  disabled={!canManage}
                  error={formState.errors.timezone?.message}
                />

                <div className="space-y-3">
                  {gridMessage && <p className="text-body-sm text-danger-fg">{gridMessage}</p>}

                  <div
                    className={cn(
                      "hidden gap-3 text-body-sm font-medium text-neutral-600 sm:grid",
                      HOURS_GRID_CLASS,
                    )}
                  >
                    <span>Dia</span>
                    <span>Abertura</span>
                    <span>Fechamento</span>
                    <span className="sr-only">Ações</span>
                  </div>

                  {WEEKDAYS.map(({ value, label }, index) => (
                    <BusinessHourRow
                      key={value}
                      index={index}
                      label={label}
                      disabled={!canManage}
                    />
                  ))}
                </div>
                {flagged.length > 0 && !updateMutation.isPending && (
                  <LuxConflictBanner
                    title="Agendamentos precisam de revisão"
                    message={`${describeFlaggedDays(flagged)} — ficaram fora do horário de atendimento e voltaram para pendente. A recepção precisa reagendar com cada paciente.`}
                    onDismiss={() => setFlagged([])}
                  />
                )}

                {canManage && (
                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      className="w-full sm:w-auto"
                      disabled={!hydrated || updateMutation.isPending}
                    >
                      {updateMutation.isPending ? "Salvando…" : "Salvar horários"}
                    </Button>
                  </div>
                )}
              </form>
            </fieldset>
          </FormProvider>
        )}
      </CardContent>
    </Card>
  );
}
