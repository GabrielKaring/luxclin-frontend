"use client";

import { useMemo, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { Button, LuxPageHeader } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { useProfessionals } from "@/features/professionals/hooks/useProfessionals";
import { useAgenda } from "../hooks/useAppointments";
import { AgendaToolbar } from "./AgendaToolbar";
import { AgendaGrid } from "./AgendaGrid";
import { StatusLegend } from "./StatusLegend";
import { NovoAgendamentoDrawer } from "./NovoAgendamentoDrawer";
import { AppointmentDetailsDrawer } from "./AppointmentDetailsDrawer";

type Prefill = { date: string; time: string; professionalId: string };

export function AgendaView() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [professionalId, setProfessionalId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [prefill, setPrefill] = useState<Prefill | undefined>();
  const [selected, setSelected] = useState<Appointment | null>(null);

  const { data: professionals = [] } = useProfessionals();
  const { data: appointments = [], isLoading } = useAgenda(date, professionalId);

  const columns = useMemo(
    () => (professionalId ? professionals.filter((p) => p.id === professionalId) : professionals),
    [professionals, professionalId],
  );

  function openCreate(next?: Prefill) {
    setPrefill(next);
    setCreateOpen(true);
  }

  return (
    <div className="flex flex-col gap-4">
      <LuxPageHeader
        title="Agenda"
        subtitle="Visualize e gerencie os agendamentos da clínica"
        actions={
          <Button onClick={() => openCreate()}>
            <CalendarPlus className="size-4" />
            Novo agendamento
          </Button>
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
          onSelectSlot={openCreate}
          onSelectAppointment={setSelected}
        />
      )}

      <NovoAgendamentoDrawer open={createOpen} onOpenChange={setCreateOpen} prefill={prefill} />
      <AppointmentDetailsDrawer
        appointment={selected}
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
      />
    </div>
  );
}
