"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus } from "lucide-react";
import { LuxDrawer, Button } from "@/shared/ui";
import { appointmentFormSchema, type AppointmentForm } from "../schemas";
import { useCreateAppointment } from "../hooks/useAppointments";
import { ConflictSuggestions } from "./ConflictSuggestions";
import { AppointmentFormFields } from "./AppointmentFormFields";
import { AppointmentConflictError, conflictLabel } from "@/shared/lib/appointments/errors";
import { calendarDate, formatTime, instantAt } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

interface ConflictState {
  title: string;
  message: string;
  suggestions: string[];
}

export interface AppointmentPrefill {
  date?: string;
  time?: string;
  professionalId?: string;
  patientId?: string;
  patientName?: string;
  procedureId?: string;
  procedureName?: string;
}

interface NewAppointmentDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prefill?: AppointmentPrefill;
}

function formValues(prefill?: AppointmentPrefill): AppointmentForm {
  return {
    patient_id: prefill?.patientId ?? "",
    procedure_id: prefill?.procedureId ?? "",
    date: prefill?.date ?? "",
    time: prefill?.time ?? "",
    professional_id: prefill?.professionalId ?? "",
    room_id: "",
    notes: "",
  };
}

export function NewAppointmentDrawer({ open, onOpenChange, prefill }: Readonly<NewAppointmentDrawerProps>) {
  const timeZone = useClinicTimezone();
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const createAppointment = useCreateAppointment();

  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<AppointmentForm>({
    resolver: zodResolver(appointmentFormSchema),
    defaultValues: formValues(),
  });

  useEffect(() => {
    if (!open) return;
    reset(formValues(prefill));
    setConflict(null);
  }, [open, prefill, reset]);

  async function onSubmit(data: AppointmentForm) {
    setConflict(null);
    try {
      await createAppointment.mutateAsync({
        client_id: data.patient_id,
        professional_id: data.professional_id,
        procedure_id: data.procedure_id,
        room_id: data.room_id,
        starts_at: instantAt(data.date, data.time, timeZone),
        notes: data.notes,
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
      title="Novo agendamento"
      subtitle="Preencha os dados para criar um novo agendamento"
      footerGrid
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit(onSubmit)} disabled={createAppointment.isPending}>
            <CalendarPlus className="size-4" />
            {createAppointment.isPending ? "Salvando..." : "Confirmar agendamento"}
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
        selectedNames={{ patient: prefill?.patientName, procedure: prefill?.procedureName }}
      />
    </LuxDrawer>
  );
}
