"use client";

import { cn } from "@/shared/lib/utils";
import { LuxAppointmentBlock, LuxAppointmentCard, LuxEmptyState } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";

interface Professional {
  id: string;
  name: string;
}

interface AgendaGridProps {
  date: string;
  appointments: Appointment[];
  professionals: Professional[];
  onSelectSlot: (prefill: { date: string; time: string; professionalId: string }) => void;
  onSelectAppointment: (appointment: Appointment) => void;
}

const HOURS = Array.from({ length: 11 }, (_, i) => i + 8); // 08h–18h

function hourOf(iso: string): number {
  return new Date(iso).getHours();
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function AgendaGrid({
  date,
  appointments,
  professionals,
  onSelectSlot,
  onSelectAppointment,
}: AgendaGridProps) {
  if (professionals.length === 0) {
    return <LuxEmptyState title="Sem profissionais" message="Cadastre profissionais para visualizar a agenda." />;
  }

  return (
    <>
      {/* Grade desktop — colunas por profissional, linhas por hora */}
      <div className="hidden overflow-x-auto rounded-md border border-neutral-200 bg-white lg:block">
        <div
          className="grid min-w-[720px]"
          style={{ gridTemplateColumns: `72px repeat(${professionals.length}, minmax(0, 1fr))` }}
        >
          <div className="sticky left-0 z-10 border-b border-neutral-200 bg-neutral-50" />
          {professionals.map((p) => (
            <div key={p.id} className="border-b border-l border-neutral-200 bg-neutral-50 px-3 py-2 text-center text-sm font-semibold text-neutral-700">
              {p.name}
            </div>
          ))}

          {HOURS.map((hour) => (
            <div key={hour} className="contents">
              <div className="border-b border-neutral-100 px-2 py-2 text-right text-caption">
                {String(hour).padStart(2, "0")}:00
              </div>
              {professionals.map((p) => {
                const cell = appointments.filter(
                  (a) => a.professional_id === p.id && hourOf(a.scheduled_at) === hour,
                );
                const cellClass = "min-h-14 border-b border-l border-neutral-100 p-1";

                // Célula vazia é o próprio botão de criação; célula com
                // agendamentos é um container (evita <button> aninhado).
                if (cell.length === 0) {
                  return (
                    <button
                      key={p.id + hour}
                      aria-label="Criar agendamento neste horário"
                      onClick={() =>
                        onSelectSlot({ date, time: `${String(hour).padStart(2, "0")}:00`, professionalId: p.id })
                      }
                      className={cn(cellClass, "text-left hover:bg-neutral-50/60")}
                    />
                  );
                }

                return (
                  <div key={p.id + hour} className={cn(cellClass, "space-y-1")}>
                    {cell.map((a) => (
                      <LuxAppointmentBlock
                        key={a.id}
                        time={timeLabel(a.scheduled_at)}
                        patient={a.patient_name ?? "Paciente"}
                        service={a.procedure_name}
                        status={a.status}
                        onClick={() => onSelectAppointment(a)}
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Lista mobile — CA06 responsividade */}
      <div className="flex flex-col gap-2 lg:hidden">
        {appointments.length === 0 ? (
          <LuxEmptyState title="Sem agendamentos" message="Nenhum agendamento para este dia." />
        ) : (
          [...appointments]
            .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
            .map((a) => (
              <LuxAppointmentCard
                key={a.id}
                time={timeLabel(a.scheduled_at)}
                duration={`${a.duration_minutes}min`}
                patient={a.patient_name ?? "Paciente"}
                service={a.procedure_name ?? ""}
                professional={a.professional_name}
                room={a.room_name}
                status={a.status}
                onClick={() => onSelectAppointment(a)}
              />
            ))
        )}
      </div>
    </>
  );
}
