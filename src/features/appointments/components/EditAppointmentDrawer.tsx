"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { LuxDrawer, Button } from "@/shared/ui";
import { useClientOptions, useProcedureOptions } from "@/shared/api/lookups";
import type { Appointment } from "@/shared/types/appointment";
import { appointmentFormSchema, type AppointmentForm } from "../schemas";
import { useUpdateAppointment } from "../hooks/useAppointments";
import { ConflictSuggestions } from "./ConflictSuggestions";
import { AppointmentFormFields, type EditingSlot } from "./AppointmentFormFields";
import { AppointmentConflictError, conflictLabel } from "@/shared/lib/appointments/errors";
import { calendarDate, formatTime, instantAt } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

interface ConflictState {
  title: string;
  message: string;
  suggestions: string[];
}

interface EditAppointmentDrawerProps {
  appointment: Appointment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formValues(appointment: Appointment, timeZone?: string): AppointmentForm {
  return {
    patient_id: appointment.patient_id,
    procedure_id: appointment.procedure_id,
    date: calendarDate(appointment.scheduled_at, timeZone),
    time: formatTime(appointment.scheduled_at, timeZone),
    professional_id: appointment.professional_id,
    room_id: appointment.room_id ?? "",
    notes: appointment.notes ?? "",
  };
}

export function EditAppointmentDrawer({ appointment, open, onOpenChange }: Readonly<EditAppointmentDrawerProps>) {
  const timeZone = useClinicTimezone();
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const { data: patients } = useClientOptions();
  const { data: procedures } = useProcedureOptions();
  const updateAppointment = useUpdateAppointment();

  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<AppointmentForm>({ resolver: zodResolver(appointmentFormSchema) });

  useEffect(() => {
    if (!open || !appointment) return;
    reset(formValues(appointment, timeZone));
    setConflict(null);
  }, [open, appointment, reset, timeZone]);

  const editing = useMemo<EditingSlot | undefined>(
    () =>
      appointment
        ? {
            startsAt: appointment.scheduled_at,
            professionalId: appointment.professional_id,
            procedureId: appointment.procedure_id,
          }
        : undefined,
    [appointment],
  );

  if (!appointment) return null;

  async function onSubmit(data: AppointmentForm) {
    if (!appointment) return;
    setConflict(null);
    try {
      await updateAppointment.mutateAsync({
        id: appointment.id,
        professional_id: data.professional_id,
        procedure_id: data.procedure_id,
        room_id: data.room_id,
        starts_at: instantAt(data.date, data.time, timeZone),
        notes: data.notes?.trim() || null,
      });
      onOpenChange(false);
    } catch (error) {
      if (error instanceof AppointmentConflictError) {
        setConflict({
          title: conflictLabel(error.conflict),
          message: error.message,
          suggestions: error.suggestions,
        });
      }
    }
  }

  function applySuggestion(iso: string) {
    setValue("date", calendarDate(iso, timeZone));
    setValue("time", formatTime(iso, timeZone));
    setConflict(null);
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Editar agendamento"
      subtitle={appointment.patient_name ?? "Altere os dados do agendamento"}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={updateAppointment.isPending}>
            <Save className="size-4" />
            {updateAppointment.isPending ? "Salvando..." : "Salvar alterações"}
          </Button>
        </>
      }
    >
      {conflict && (
        <ConflictSuggestions
          title={conflict.title}
          message={conflict.message}
          suggestions={conflict.suggestions}
          onDismiss={() => setConflict(null)}
          onSelect={applySuggestion}
        />
      )}

      <AppointmentFormFields
        control={control}
        register={register}
        errors={errors}
        setValue={setValue}
        patients={patients}
        procedures={procedures}
        selectedNames={{ patient: appointment.patient_name, procedure: appointment.procedure_name }}
        lockPatient
        editing={editing}
      />
    </LuxDrawer>
  );
}
