"use client";

import { useMemo, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { Button, LuxAccessDenied, LuxPageHeader } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { useProfessionalOptions } from "@/shared/api/lookups";
import { useAgenda, useConfirmAppointment } from "../hooks/useAppointments";
import { todayDate } from "../lib/datetime";
import { isForbidden } from "../lib/errors";
import { AgendaToolbar } from "./AgendaToolbar";
import { AgendaGrid } from "./AgendaGrid";
import { StatusLegend } from "./StatusLegend";
import { NewAppointmentDrawer, type AppointmentPrefill } from "./NewAppointmentDrawer";
import { AppointmentDetailsDrawer } from "./AppointmentDetailsDrawer";
import { EditAppointmentDrawer } from "./EditAppointmentDrawer";

interface AgendaViewProps {
  canManage: boolean;
  canOpenMedicalRecord?: boolean;
}

export function AgendaView({ canManage, canOpenMedicalRecord }: Readonly<AgendaViewProps>) {
  const [date, setDate] = useState(todayDate);
  const [professionalId, setProfessionalId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [prefill, setPrefill] = useState<AppointmentPrefill | undefined>();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Appointment | null>(null);

  const { data: professionals = [] } = useProfessionalOptions();
  const { data: appointments = [], isLoading, error } = useAgenda(date, professionalId);
  const confirm = useConfirmAppointment();
  const [confirmingIds, setConfirmingIds] = useState<ReadonlySet<string>>(new Set());

  const selected = useMemo(
    () => appointments.find((a) => a.id === selectedId) ?? null,
    [appointments, selectedId],
  );

  const columns = useMemo(
    () => (professionalId ? professionals.filter((p) => p.id === professionalId) : professionals),
    [professionals, professionalId],
  );

  function openCreate(next?: AppointmentPrefill) {
    setPrefill(next);
    setCreateOpen(true);
  }

  async function confirmPresence(appointment: Appointment) {
    setConfirmingIds((current) => new Set(current).add(appointment.id));
    try {
      await confirm.mutateAsync(appointment.id);
    } catch {
      // A mensagem de erro já é exibida pelo hook.
    } finally {
      setConfirmingIds((current) => {
        const next = new Set(current);
        next.delete(appointment.id);
        return next;
      });
    }
  }

  function openEdit(appointment: Appointment) {
    setSelectedId(null);
    setEditing(appointment);
  }

  // Data e horário ficam de fora: o intervalo liberado pelo faltoso já passou na maioria
  // dos casos, e a criação exige antecedência mínima.
  function openReschedule(appointment: Appointment) {
    setSelectedId(null);
    openCreate({
      patientId: appointment.patient_id,
      patientName: appointment.patient_name,
      procedureId: appointment.procedure_id,
      procedureName: appointment.procedure_name,
      professionalId: appointment.professional_id,
    });
  }

  if (isForbidden(error)) {
    return (
      <div className="flex flex-col gap-4">
        <LuxPageHeader title="Agenda" />
        <LuxAccessDenied message="Seu perfil não tem acesso à agenda da clínica. Fale com um administrador se precisar dele." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <LuxPageHeader
        title="Agenda"
        subtitle="Visualize e gerencie os agendamentos da clínica"
        actions={
          canManage && (
            <Button onClick={() => openCreate()}>
              <CalendarPlus className="size-4" />
              Novo agendamento
            </Button>
          )
        }
      />

      <AgendaToolbar
        date={date}
        onDateChange={setDate}
        professionalId={professionalId}
        onProfessionalChange={setProfessionalId}
        professionals={professionals}
      />

      <StatusLegend />

      {isLoading ? (
        <div className="py-16 text-center text-sm text-neutral-500">Carregando agenda...</div>
      ) : (
        <AgendaGrid
          date={date}
          appointments={appointments}
          professionals={columns}
          onSelectSlot={canManage ? openCreate : undefined}
          onSelectAppointment={(appointment) => setSelectedId(appointment.id)}
          onConfirmPresence={canManage ? confirmPresence : undefined}
          confirmingIds={confirmingIds}
        />
      )}

      <NewAppointmentDrawer open={createOpen} onOpenChange={setCreateOpen} prefill={prefill} />
      <AppointmentDetailsDrawer
        appointment={selected}
        open={selected !== null}
        onOpenChange={(open) => !open && setSelectedId(null)}
        onEdit={canManage ? openEdit : undefined}
        onReschedule={canManage ? openReschedule : undefined}
        canManage={canManage}
        canOpenMedicalRecord={canOpenMedicalRecord}
      />
      <EditAppointmentDrawer
        appointment={editing}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
    </div>
  );
}
