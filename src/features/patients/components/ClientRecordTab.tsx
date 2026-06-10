"use client";

import { Stethoscope } from "lucide-react";
import { LuxEmptyState } from "@/shared/ui";
import { formatDate } from "@/shared/lib/utils";
import { useClientAppointments } from "../hooks/useClients";

/**
 * RN04 – O prontuário exibe apenas procedimentos realizados (status concluído)
 * e suas datas, sem anotações clínicas. O prontuário técnico completo fica no
 * módulo de atendimento.
 */
export function ClientRecordTab({ clientId }: { clientId: string }) {
  const { data, isLoading, isError } = useClientAppointments(clientId, 1);

  if (isLoading) return <p className="text-center text-neutral-500 py-10">Carregando...</p>;
  if (isError) return <p className="text-center text-danger-fg py-10">Erro ao carregar prontuário.</p>;

  const done = data?.data.filter((a) => a.status === "completed") ?? [];

  if (done.length === 0) {
    return (
      <LuxEmptyState
        icon={<Stethoscope className="size-6" />}
        title="Prontuário vazio"
        message="Nenhum procedimento realizado foi registrado até o momento."
      />
    );
  }

  return (
    <ol className="relative border-l border-neutral-200 ml-3 space-y-5 py-2">
      {done.map((appointment) => (
        <li key={appointment.id} className="ml-5">
          <span className="absolute -left-[7px] mt-1 size-3 rounded-full bg-primary-600 ring-4 ring-white" />
          <p className="font-medium">{appointment.procedure?.name ?? "Procedimento"}</p>
          <p className="text-body-sm text-neutral-500">{formatDate(appointment.starts_at)}</p>
        </li>
      ))}
    </ol>
  );
}
