"use client";

import { useState } from "react";
import {
  CARD_FRAME,
  LuxBadge,
  LuxEmptyState,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxPagination,
  LuxRetryButton,
} from "@/shared/ui";
import type { LuxBadgeVariant } from "@/shared/ui";
import { cn, formatBRL, formatDate } from "@/shared/lib/utils";
import { calendarDate, formatTime } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { ClientAppointment } from "@/shared/types/client";
import { useCanViewPrices } from "@/shared/hooks/useCanViewPrices";
import { useClientAppointments } from "@/shared/hooks/useClientAppointments";

const STATUS_MAP: Record<ClientAppointment["status"], { label: string; variant: LuxBadgeVariant }> = {
  pending: { label: "Pendente", variant: "warning" },
  confirmed: { label: "Confirmado", variant: "info" },
  in_progress: { label: "Em andamento", variant: "primary" },
  completed: { label: "Concluído", variant: "success" },
  cancelled: { label: "Cancelado", variant: "danger" },
  no_show: { label: "Não compareceu", variant: "neutral" },
};

export function ClientAppointmentsTab({ clientId }: Readonly<{ clientId: string }>) {
  const [page, setPage] = useState(1);
  const timeZone = useClinicTimezone();
  const canViewPrices = useCanViewPrices();
  const { data, isLoading, isError, isFetching, refetch } = useClientAppointments(clientId, { page });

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
      <ul className={cn(CARD_FRAME, "divide-y divide-neutral-100")}>
        {data?.data.map((appointment) => {
          const status = STATUS_MAP[appointment.status];
          return (
            <li key={appointment.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium truncate">
                  {appointment.procedure?.name ?? "Procedimento"}
                </p>
                <p className="text-body-sm text-neutral-600 truncate">
                  {formatDate(calendarDate(appointment.starts_at, timeZone))} ·{" "}
                  {formatTime(appointment.starts_at, timeZone)}
                  {appointment.professional ? ` · ${appointment.professional.name}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {canViewPrices && (
                  <span className="text-body-sm text-neutral-600 hidden sm:inline">
                    {appointment.price === null ? "—" : formatBRL(Number(appointment.price))}
                  </span>
                )}
                <LuxBadge variant={status.variant}>{status.label}</LuxBadge>
              </div>
            </li>
          );
        })}
      </ul>

      {data && data.data.length > 0 && (
        <LuxPagination
          page={data.meta.current_page}
          lastPage={data.meta.last_page}
          perPage={data.meta.per_page}
          total={data.meta.total}
          itemLabel="atendimentos"
          busy={isFetching}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
