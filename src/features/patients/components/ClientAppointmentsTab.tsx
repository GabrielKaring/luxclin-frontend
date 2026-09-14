"use client";

import { useState } from "react";
import { Button, LuxBadge, LuxEmptyState, LuxListSkeleton, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import type { LuxBadgeVariant } from "@/shared/ui";
import { formatDateTime, formatBRL } from "@/shared/lib/utils";
import type { ClientAppointment } from "@/shared/types/client";
import { useClientAppointments } from "../hooks/useClients";

const STATUS_MAP: Record<ClientAppointment["status"], { label: string; variant: LuxBadgeVariant }> = {
  pending: { label: "Pendente", variant: "warning" },
  confirmed: { label: "Confirmado", variant: "info" },
  completed: { label: "Concluído", variant: "success" },
  cancelled: { label: "Cancelado", variant: "danger" },
  no_show: { label: "Não compareceu", variant: "neutral" },
};

export function ClientAppointmentsTab({ clientId }: Readonly<{ clientId: string }>) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isFetching, refetch } = useClientAppointments(clientId, page);

  if (isLoading) return <LuxListSkeleton label="Carregando os atendimentos" rows={3} />;
  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar os atendimentos"
        action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
      />
    );
  }
  if (data && data.data.length === 0) {
    return <LuxEmptyState title="Sem agendamentos" message="Este paciente ainda não possui atendimentos." />;
  }

  return (
    <div className="space-y-3">
      <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-white shadow-sm">
        {data?.data.map((appointment) => {
          const status = STATUS_MAP[appointment.status];
          return (
            <li key={appointment.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium truncate">
                  {appointment.procedure?.name ?? "Procedimento"}
                </p>
                <p className="text-body-sm text-neutral-600 truncate">
                  {formatDateTime(appointment.starts_at)}
                  {appointment.professional ? ` · ${appointment.professional.name}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-body-sm text-neutral-600 hidden sm:inline">
                  {formatBRL(Number(appointment.price))}
                </span>
                <LuxBadge variant={status.variant}>{status.label}</LuxBadge>
              </div>
            </li>
          );
        })}
      </ul>

      {data && data.meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-neutral-600">
          <span>
            Página {data.meta.current_page} de {data.meta.last_page}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.meta.last_page}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
