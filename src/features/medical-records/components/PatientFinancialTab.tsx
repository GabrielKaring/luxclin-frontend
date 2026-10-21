"use client";

import { useState } from "react";
import { Receipt } from "lucide-react";
import {
  CARD_FRAME,
  LuxEmptyState,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxPagination,
  LuxRetryButton,
} from "@/shared/ui";
import { useClientAppointments } from "@/shared/hooks/useClientAppointments";
import { calendarDate } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { cn, formatBRL, formatDate } from "@/shared/lib/utils";

export function PatientFinancialTab({ patientId }: Readonly<{ patientId: string }>) {
  const [page, setPage] = useState(1);
  const timeZone = useClinicTimezone();
  const { data, isLoading, isError, isFetching, refetch } = useClientAppointments(patientId, {
    page,
    status: "completed",
  });

  if (isLoading) return <LuxListSkeleton label="Carregando os atendimentos concluídos" rows={3} />;

  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar os valores"
        action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
      />
    );
  }

  const appointments = data?.data ?? [];

  if (appointments.length === 0) {
    return (
      <LuxEmptyState
        icon={<Receipt className="size-6" />}
        title="Nenhuma sessão concluída ainda"
        message="Os valores aparecem aqui conforme os atendimentos do paciente forem concluídos."
      />
    );
  }

  return (
    <div className="space-y-3">
      <ul className={cn(CARD_FRAME, "divide-y divide-neutral-100")}>
        {appointments.map((appointment) => (
          <li
            key={appointment.id}
            className="flex items-center justify-between gap-3 px-4 py-3"
          >
            <div className="min-w-0">
              <p className="truncate text-body-sm font-medium text-neutral-800">
                {appointment.procedure?.name ?? "Procedimento"}
              </p>
              <p className="truncate text-caption">
                {formatDate(calendarDate(appointment.starts_at, timeZone))}
                {appointment.professional ? ` · ${appointment.professional.name}` : ""}
              </p>
            </div>
            <span className="lux-num shrink-0 text-body-sm font-medium text-neutral-800">
              {appointment.price === null ? "—" : formatBRL(Number(appointment.price))}
            </span>
          </li>
        ))}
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
