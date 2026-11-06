"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CARD_FRAME,
  LuxEmptyState,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxPagination,
  LuxRetryButton,
  LuxStatusBadge,
} from "@/shared/ui";
import { cn, formatBRL, formatDate } from "@/shared/lib/utils";
import { calendarDate, formatTime } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";
import { allowsMedicalRecord, toAppointmentStatus } from "@/shared/types/appointment";
import { useCanViewPrices } from "@/shared/hooks/useCanViewPrices";
import { useClientAppointments } from "@/shared/hooks/useClientAppointments";

const ROW_LAYOUT = "flex items-center justify-between gap-3 px-4 py-3";

function AppointmentRowFrame({
  href,
  children,
}: Readonly<{ href?: string; children: React.ReactNode }>) {
  if (!href) return <div className={ROW_LAYOUT}>{children}</div>;

  return (
    <Link href={href} className={cn(ROW_LAYOUT, "transition-colors hover:bg-neutral-50")}>
      {children}
    </Link>
  );
}

export function ClientAppointmentsTab({ clientId }: Readonly<{ clientId: string }>) {
  const [page, setPage] = useState(1);
  const timeZone = useClinicTimezone();
  const canViewPrices = useCanViewPrices();
  const canOpenSession = useCan("medical-records.view");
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
          const status = toAppointmentStatus(appointment.status);
          const href =
            canOpenSession && allowsMedicalRecord(status)
              ? `/appointments/${encodeURIComponent(appointment.id)}/session?from=patient`
              : undefined;

          return (
            <li key={appointment.id}>
              <AppointmentRowFrame href={href}>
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
                  <LuxStatusBadge status={status} />
                </div>
              </AppointmentRowFrame>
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
