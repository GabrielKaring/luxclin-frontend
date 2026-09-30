"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input, Label, LuxConflictBanner, LuxToggle, Textarea } from "@/shared/ui";
import type { ProfessionalAbsence } from "@/shared/types/professional";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { AbsenceConflictError, showAbsenceFieldErrors } from "../hooks/useProfessionalAbsences";
import { absenceFormValues } from "../lib/absences";
import { absenceSchema, type AbsenceSchema } from "../schemas";

export const ABSENCE_FORM_ID = "absence-form";

interface AbsenceFormProps {
  professionalId: string;
  absence?: ProfessionalAbsence;
  onSubmit: (data: AbsenceSchema) => Promise<void>;
  onSaved: () => void;
}

interface Conflict {
  count: number;
  startDate: string;
}

function FieldError({ message }: Readonly<{ message?: string }>) {
  return message ? <p className="text-body-sm text-danger-fg">{message}</p> : null;
}

function conflictMessage(count: number): string {
  return count === 1
    ? "Existe 1 agendamento deste profissional no período. Remarque-o antes de registrar a ausência."
    : `Existem ${count} agendamentos deste profissional no período. Remarque-os antes de registrar a ausência.`;
}

export function AbsenceForm({
  professionalId,
  absence,
  onSubmit,
  onSaved,
}: Readonly<AbsenceFormProps>) {
  const router = useRouter();
  const timeZone = useClinicTimezone();
  const [conflict, setConflict] = useState<Conflict | null>(null);

  const form = useForm<AbsenceSchema>({
    resolver: zodResolver(absenceSchema),
    defaultValues: absenceFormValues(absence, timeZone),
  });

  const allDay = form.watch("all_day");
  const { errors, isSubmitting } = form.formState;
  const clearConflict = () => setConflict(null);

  async function submit(data: AbsenceSchema) {
    setConflict(null);
    try {
      await onSubmit(data);
      onSaved();
    } catch (error) {
      if (error instanceof AbsenceConflictError) {
        setConflict({ count: error.appointmentsCount, startDate: error.startDate });
        return;
      }
      showAbsenceFieldErrors(error, form.setError);
    }
  }

  function openAgenda(startDate: string) {
    const params = new URLSearchParams({ professional: professionalId, date: startDate });
    router.push(`/appointments?${params}`);
  }

  return (
    <form
      id={ABSENCE_FORM_ID}
      noValidate
      onSubmit={form.handleSubmit(submit)}
      className="flex flex-col gap-3.5"
    >
      {conflict && (
        <LuxConflictBanner
          title="Agendamentos no período"
          message={conflictMessage(conflict.count)}
          resolveLabel="Ver na agenda"
          onResolve={() => openAgenda(conflict.startDate)}
        />
      )}

      <div className="flex items-center justify-between gap-3">
        <span className="text-body-sm font-medium" aria-hidden>
          Dia inteiro
        </span>
        <LuxToggle
          label="Dia inteiro"
          checked={allDay}
          disabled={isSubmitting}
          onCheckedChange={(checked) => {
            clearConflict();
            form.setValue("all_day", checked, {
              shouldDirty: true,
              shouldValidate: form.formState.isSubmitted,
            });
          }}
        />
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="absence-start-date">{allDay ? "Primeiro dia *" : "Início *"}</Label>
          <Input
            id="absence-start-date"
            type="date"
            aria-invalid={!!errors.start_date}
            {...form.register("start_date", { onChange: clearConflict })}
          />
          {!allDay && (
            <Input
              id="absence-start-time"
              type="time"
              aria-label="Horário de início"
              aria-invalid={!!errors.start_time}
              {...form.register("start_time", { onChange: clearConflict })}
            />
          )}
          <FieldError message={errors.start_date?.message ?? errors.start_time?.message} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="absence-end-date">{allDay ? "Último dia *" : "Fim *"}</Label>
          <Input
            id="absence-end-date"
            type="date"
            aria-invalid={!!errors.end_date}
            {...form.register("end_date", { onChange: clearConflict })}
          />
          {!allDay && (
            <Input
              id="absence-end-time"
              type="time"
              aria-label="Horário de fim"
              aria-invalid={!!errors.end_time}
              {...form.register("end_time", { onChange: clearConflict })}
            />
          )}
          <FieldError message={errors.end_date?.message ?? errors.end_time?.message} />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="absence-reason">Motivo</Label>
        <Textarea
          id="absence-reason"
          rows={3}
          placeholder="Ex: férias, congresso"
          aria-invalid={!!errors.reason}
          {...form.register("reason")}
        />
        <FieldError message={errors.reason?.message} />
      </div>
    </form>
  );
}
