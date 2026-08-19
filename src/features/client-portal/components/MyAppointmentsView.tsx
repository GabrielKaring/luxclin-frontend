"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarPlus, CalendarX, History } from "lucide-react";
import {
  Button,
  LuxConfirmDialog,
  LuxEmptyState,
  LuxLoadFailed,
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
import { formatAppointmentDate, formatAppointmentTime } from "../lib/format";
import { AppointmentListItem } from "./AppointmentListItem";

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
  const { data, isLoading, isError, isFetching, hasNextPage, fetchNextPage, refetch } =
    usePortalAppointmentList(scope);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="h-32 animate-pulse rounded-md border border-neutral-200 bg-white" />
        <div className="h-32 animate-pulse rounded-md border border-neutral-200 bg-white" />
      </div>
    );
  }

  const appointments = data?.appointments ?? [];

  if (isError && appointments.length === 0) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar seus agendamentos"
        message="Verifique a conexão e tente de novo."
        action={
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}>
            {isFetching ? "Carregando…" : "Tentar novamente"}
          </Button>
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

      {(hasNextPage || isError) && (
        <div className="flex flex-col items-center gap-2">
          {isError && (
            <span className="text-body-sm text-danger-fg">
              Não foi possível atualizar a lista.
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            disabled={isFetching}
            onClick={() => (isError ? refetch() : fetchNextPage())}
          >
            {isFetching ? "Carregando…" : isError ? "Tentar novamente" : "Carregar mais"}
          </Button>
        </div>
      )}
    </div>
  );
}

export function MyAppointmentsView() {
  const [toCancel, setToCancel] = useState<PortalAppointment | null>(null);
  const cancelAppointment = useCancelPortalAppointment();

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

      <Tabs defaultValue="upcoming">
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
              {formatAppointmentDate(toCancel.starts_at)} às{" "}
              {formatAppointmentTime(toCancel.starts_at)} será cancelado. Para remarcar, será
              preciso agendar de novo.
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
