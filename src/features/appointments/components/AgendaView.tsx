"use client";

import { useMemo, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { Button, LuxAccessDenied, LuxPageHeader } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { useProfessionalOptions } from "@/shared/api/lookups";
import { useAgenda } from "../hooks/useAppointments";
import { isForbidden } from "../lib/errors";
import { AgendaToolbar } from "./AgendaToolbar";
import { AgendaGrid } from "./AgendaGrid";
import { StatusLegend } from "./StatusLegend";
import { NewAppointmentDrawer } from "./NewAppointmentDrawer";
import { AppointmentDetailsDrawer } from "./AppointmentDetailsDrawer";
import { EditAppointmentDrawer } from "./EditAppointmentDrawer";

type Prefill = { date: string; time: string; professionalId: string };

interface AgendaViewProps {
  canManage: boolean;
  canOpenMedicalRecord?: boolean;
}

export function AgendaView({ canManage, canOpenMedicalRecord }: Readonly<AgendaViewProps>) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [professionalId, setProfessionalId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [prefill, setPrefill] = useState<Prefill | undefined>();
  const [selected, setSelected] = useState<Appointment | null>(null);
  const [editing, setEditing] = useState<Appointment | null>(null);

  const { data: professionals = [] } = useProfessionalOptions();
  const { data: appointments = [], isLoading, error } = useAgenda(date, professionalId);

  const columns = useMemo(
    () => (professionalId ? professionals.filter((p) => p.id === professionalId) : professionals),
    [professionals, professionalId],
  );

  function openCreate(next?: Prefill) {
    setPrefill(next);
    setCreateOpen(true);
  }

  function openEdit(appointment: Appointment) {
    setSelected(null);
    setEditing(appointment);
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
          onSelectAppointment={setSelected}
        />
      )}

      <NewAppointmentDrawer open={createOpen} onOpenChange={setCreateOpen} prefill={prefill} />
      <AppointmentDetailsDrawer
        appointment={selected}
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
        onEdit={canManage ? openEdit : undefined}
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
