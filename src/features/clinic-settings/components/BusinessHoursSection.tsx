"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Label } from "@/shared/ui";
import { parseFieldErrors } from "@/shared/api";
import { clinicSettingsSchema, CLINIC_TIMEZONES, type ClinicSettingsSchema } from "../schemas";
import { useClinicSettings } from "../hooks/useClinicSettings";
import { ClinicSettingsUpdateError, useUpdateClinicSettings } from "../hooks/useUpdateClinicSettings";

/** Opções `H:i` de 00:00 a 23:30 na granularidade de 30 minutos. */
const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const hours = String(Math.floor(i / 2)).padStart(2, "0");
  const minutes = i % 2 === 0 ? "00" : "30";
  return `${hours}:${minutes}`;
});

const SELECT_CLASS =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

interface BusinessHoursSectionProps {
  canManage: boolean;
}

export function BusinessHoursSection({ canManage }: BusinessHoursSectionProps) {
  const { data: settings, isLoading, isError } = useClinicSettings();
  const updateMutation = useUpdateClinicSettings();

  const form = useForm<ClinicSettingsSchema>({
    resolver: zodResolver(clinicSettingsSchema),
  });
  const { register, handleSubmit, reset, setError, formState } = form;

  useEffect(() => {
    if (settings) {
      reset({
        timezone: settings.timezone,
        opening_time: settings.opening_time,
        closing_time: settings.closing_time,
      });
    }
  }, [settings, reset]);

  // CA 04: quem não gerencia não vê a seção.
  if (!canManage) return null;

  async function onSubmit(data: ClinicSettingsSchema) {
    try {
      await updateMutation.mutateAsync(data);
      toast.success("Horário de funcionamento atualizado.");
    } catch (err) {
      // CA 03: 422 vira mensagem por campo, sem toast genérico engolindo a validação.
      if (err instanceof ClinicSettingsUpdateError) {
        const fieldErrors = parseFieldErrors(err.body);
        const entries = Object.entries(fieldErrors);
        if (entries.length > 0) {
          entries.forEach(([field, message]) =>
            setError(field as keyof ClinicSettingsSchema, { message }),
          );
          return;
        }
      }
      toast.error(err instanceof Error ? err.message : "Erro ao salvar o horário de funcionamento.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Horário de funcionamento</CardTitle>
        <CardDescription>
          Define a janela de atendimento da clínica e o fuso usado na agenda.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando configurações…</p>
        ) : isError ? (
          <p className="text-sm text-destructive">
            Não foi possível carregar as configurações da clínica.
          </p>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="timezone">Fuso horário</Label>
              <select id="timezone" className={SELECT_CLASS} {...register("timezone")}>
                {CLINIC_TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
              {formState.errors.timezone && (
                <p className="text-sm text-destructive">{formState.errors.timezone.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="opening_time">Abertura</Label>
                <select id="opening_time" className={SELECT_CLASS} {...register("opening_time")}>
                  {TIME_OPTIONS.map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </select>
                {formState.errors.opening_time && (
                  <p className="text-sm text-destructive">
                    {formState.errors.opening_time.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="closing_time">Fechamento</Label>
                <select id="closing_time" className={SELECT_CLASS} {...register("closing_time")}>
                  {TIME_OPTIONS.map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </select>
                {formState.errors.closing_time && (
                  <p className="text-sm text-destructive">
                    {formState.errors.closing_time.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Salvando…" : "Salvar"}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
