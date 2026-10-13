"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarPlus, CalendarX, History } from "lucide-react";
import {
  Button,
  CARD_FRAME,
  LuxConfirmDialog,
  LuxEmptyState,
  LuxLoadFailed,
  LuxRetryButton,
  LuxPageHeader,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui";
import type { PortalAppointment } from "@/shared/types/portalAppointment";
import {
  useCancelPortalAppointment,
  usePortalAppointmentList,
  type PortalAppointmentScope,
} from "../hooks/usePortalAppointments";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { cn } from "@/shared/lib/utils";
import { formatWhenAtClinic } from "../lib/format";
import { portalLoadMessage } from "../lib/unavailable";
import { AppointmentListItem } from "./AppointmentListItem";
import { LoadMore } from "./LoadMore";

interface AppointmentListProps {
  scope: PortalAppointmentScope;
  emptyTitle: string;
  emptyMessage: string;
  emptyIcon: React.ReactNode;
  emptyAction?: React.ReactNode;
  onCancel?: (appointment: PortalAppointment) => void;
}

function AppointmentList({
  scope,
  emptyTitle,
  emptyMessage,
  emptyIcon,
  emptyAction,
  onCancel,
}: Readonly<AppointmentListProps>) {
  const { data, isLoading, isError, error, isFetching, hasNextPage, fetchNextPage, refetch } =
    usePortalAppointmentList(scope);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className={cn(CARD_FRAME, "h-32 animate-pulse")} />
        <div className={cn(CARD_FRAME, "h-32 animate-pulse")} />
      </div>
    );
  }

  const appointments = data?.appointments ?? [];

  if (isError && appointments.length === 0) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar seus agendamentos"
        message={portalLoadMessage(error)}
        action={
          <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
        }
      />
    );
  }

  if (appointments.length === 0) {
    return (
      <LuxEmptyState
        icon={emptyIcon}
        title={emptyTitle}
        message={emptyMessage}
        action={emptyAction}
      />
    );
  }

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {appointments.map((appointment) => (
          <li key={appointment.id}>
            <AppointmentListItem appointment={appointment} onCancel={onCancel} />
          </li>
        ))}
      </ul>

      <LoadMore
        hasNextPage={hasNextPage}
        isError={isError}
        isFetching={isFetching}
        errorMessage="Não foi possível atualizar a lista."
        onLoadMore={fetchNextPage}
        onRetry={refetch}
      />
    </div>
  );
}

export function MyAppointmentsView() {
  const [toCancel, setToCancel] = useState<PortalAppointment | null>(null);
  const cancelAppointment = useCancelPortalAppointment();
  const timeZone = useClinicTimezone();

  function confirmCancel() {
    if (!toCancel) return;

    cancelAppointment.mutate(toCancel.id, { onSettled: () => setToCancel(null) });
  }

  return (
    <div>
      <LuxPageHeader
        title="Meus agendamentos"
        subtitle="Acompanhe o que está marcado e o que já passou."
      />

      <Tabs defaultValue="upcoming" variant="pill">
        <TabsList aria-label="Filtro dos agendamentos" className="mb-4 w-full sm:w-auto">
          <TabsTrigger value="upcoming" className="flex-1 sm:flex-none">
            Próximos
          </TabsTrigger>
          <TabsTrigger value="past" className="flex-1 sm:flex-none">
            Anteriores
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming">
          <AppointmentList
            scope="upcoming"
            emptyIcon={<CalendarX className="size-6" />}
            emptyTitle="Você não tem agendamentos marcados"
            emptyMessage="Quando você agendar um procedimento, ele aparece aqui."
            emptyAction={
              <Button asChild>
                <Link href="/portal/booking">
                  <CalendarPlus className="size-4" />
                  Agendar procedimento
                </Link>
              </Button>
            }
            onCancel={setToCancel}
          />
        </TabsContent>

        <TabsContent value="past">
          <AppointmentList
            scope="past"
            emptyIcon={<History className="size-6" />}
            emptyTitle="Você ainda não tem agendamentos anteriores"
            emptyMessage="O que já passou aparece aqui, com o status de cada atendimento."
          />
        </TabsContent>
      </Tabs>

      <LuxConfirmDialog
        open={!!toCancel}
        onOpenChange={(open) => !open && setToCancel(null)}
        title="Cancelar agendamento"
        description={
          toCancel ? (
            <>
              {toCancel.procedure?.name ?? "O procedimento"} de{" "}
              {formatWhenAtClinic(toCancel.starts_at, timeZone)} será cancelado. Para
              remarcar, será preciso agendar de novo.
            </>
          ) : null
        }
        confirmLabel="Cancelar agendamento"
        pendingLabel="Cancelando…"
        cancelLabel="Voltar"
        destructive
        pending={cancelAppointment.isPending}
        onConfirm={confirmCancel}
      />
    </div>
  );
}
