"use client";

import { useMemo, useState } from "react";
import { CalendarPlus } from "lucide-react";
import {
  Button,
  LuxConflictBanner,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRetryButton,
} from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { useEquipmentOptions, type LookupOption } from "@/shared/api/lookups";
import { useAgenda } from "@/shared/hooks/useAgenda";
import { useAppointmentsInReview } from "@/shared/hooks/useAppointmentsInReview";
import { useAgendaFilters } from "../hooks/useAgendaFilters";
import { useAppointmentSelection } from "../hooks/useAppointmentSelection";
import { useConfirmPresence } from "../hooks/useConfirmPresence";
import { todayDate } from "@/shared/lib/datetime";
import { describeInReview, describePeriod } from "../lib/labels";
import { agendaPeriod, type AgendaRange } from "../lib/period";
import { filterAgenda } from "../lib/filters";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";
import { failureMessage, isAccessDenied, isUserRetryable } from "@/shared/lib/http-error";
import { AgendaAccessDenied } from "./AgendaAccessDenied";
import { AgendaToolbar } from "./AgendaToolbar";
import { AgendaCalendar } from "./AgendaCalendar";
import { NewAppointmentDrawer, type AppointmentPrefill } from "./NewAppointmentDrawer";
import { AppointmentDetailsDrawer } from "./AppointmentDetailsDrawer";
import { EditAppointmentDrawer } from "./EditAppointmentDrawer";

interface AgendaViewProps {
  initialDate?: string;
  initialAppointmentId?: string;
  initialProfessionalId?: string;
  viewer: LookupOption;
}

export function AgendaView({
  initialDate,
  initialAppointmentId,
  initialProfessionalId,
  viewer,
}: Readonly<AgendaViewProps>) {
  const viewsAll = useCan("appointments.view-all");
  const viewsOwn = useCan("appointments.view-own");
  const ownAgenda = !viewsAll && viewsOwn;
  const canCreate = useCan("appointments.create") && !ownAgenda;
  const canEdit = useCan("appointments.edit");
  const canFilterProfessionals = useCan("professionals.view") && !ownAgenda;
  const canFilterResources = useCan("resources.manage");
  const timeZone = useClinicTimezone();
  const [date, setDate] = useState(() => initialDate ?? todayDate(timeZone));
  const [range, setRange] = useState<AgendaRange>(initialAppointmentId ? "day" : "week");
  const { filters, confirmingProfessional, setFilters, professionals } = useAgendaFilters(
    initialProfessionalId,
    canFilterProfessionals,
  );
  const { professionalId, roomId, equipmentId } = filters;
  const [createOpen, setCreateOpen] = useState(false);
  const [prefill, setPrefill] = useState<AppointmentPrefill | undefined>();
  const [editing, setEditing] = useState<Appointment | null>(null);

  const { data: equipment = [] } = useEquipmentOptions({ enabled: canFilterResources });
  const period = useMemo(() => agendaPeriod(range, date), [range, date]);
  const { days } = period;
  const { data, isPending, isFetching, error, refetch } = useAgenda(
    period.first,
    professionalId,
    undefined,
    period.last,
    { enabled: !confirmingProfessional },
  );
  const { appointments, count } = useMemo(
    () => filterAgenda(data, { roomId, equipmentId }),
    [data, roomId, equipmentId],
  );
  const { data: inReview } = useAppointmentsInReview(professionalId, {
    enabled: canEdit && !confirmingProfessional,
  });
  const review = inReview?.firstDate
    ? { count: inReview.count, firstDate: inReview.firstDate }
    : null;
  const { confirmingIds, confirmPresence } = useConfirmPresence();
  const {
    selected,
    select,
    close: closeDetails,
  } = useAppointmentSelection(appointments, Boolean(data), date, initialAppointmentId);

  const columns = useMemo(() => {
    if (ownAgenda) return [viewer];

    return professionalId ? professionals.filter((p) => p.id === professionalId) : professionals;
  }, [ownAgenda, viewer, professionals, professionalId]);

  function openCreate(next?: AppointmentPrefill) {
    setPrefill(next);
    setCreateOpen(true);
  }

  function openEdit(appointment: Appointment) {
    closeDetails();
    setEditing(appointment);
  }

  // Data e horário ficam de fora: o intervalo liberado pelo faltoso já passou na maioria
  // dos casos, e a criação exige antecedência mínima.
  function openReschedule(appointment: Appointment) {
    closeDetails();
    openCreate({
      patientId: appointment.patient_id,
      patientName: appointment.patient_name,
      procedureId: appointment.procedure_id,
      procedureName: appointment.procedure_name,
      professionalId: appointment.professional_id,
    });
  }

  if (isAccessDenied(error)) return <AgendaAccessDenied error={error} />;

  return (
    <div>
      <LuxPageHeader
        title="Agenda"
        subtitle={data ? describePeriod(period.label, appointments.length) : period.label}
        actions={
          canCreate && (
            <Button onClick={() => openCreate()}>
              <CalendarPlus className="size-4" />
              Novo agendamento
            </Button>
          )
        }
      />

      <div className="space-y-6">
        {review && (
          <LuxConflictBanner
            title="Agendamentos precisam de revisão"
            message={describeInReview(review.count, review.firstDate)}
            resolveLabel="Ir para a data"
            onResolve={() => setDate(review.firstDate)}
          />
        )}

        <div className="space-y-4">
          <AgendaToolbar
            date={date}
            onDateChange={setDate}
            range={range}
            onRangeChange={setRange}
            filters={filters}
            onFiltersChange={setFilters}
            professionals={professionals}
            showsProfessionalFilter={canFilterProfessionals}
            equipment={equipment}
            count={count}
          />

          {isPending && <LuxListSkeleton label="Carregando a agenda" rows={8} />}

          {!isPending && error && !data && (
            <LuxLoadFailed
              title="Não foi possível carregar a agenda"
              message={failureMessage(error)}
              action={
                isUserRetryable(error) ? (
                  <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
                ) : undefined
              }
            />
          )}

          {!isPending && data && (
            <AgendaCalendar
              range={range}
              date={date}
              days={days}
              today={todayDate(timeZone)}
              appointments={appointments}
              professionals={columns}
              onSelectSlot={canCreate ? openCreate : undefined}
              onCreate={canCreate ? () => openCreate() : undefined}
              onSelectDay={(day) => {
                setDate(day);
                setRange("day");
              }}
              onSelectAppointment={(appointment) => select(appointment.id)}
              onConfirmPresence={canEdit ? confirmPresence : undefined}
              confirmingIds={confirmingIds}
            />
          )}
        </div>
      </div>

      <NewAppointmentDrawer open={createOpen} onOpenChange={setCreateOpen} prefill={prefill} />
      <AppointmentDetailsDrawer
        appointment={selected}
        open={selected !== null}
        onOpenChange={(open) => !open && closeDetails()}
        onEdit={openEdit}
        onReschedule={canCreate ? openReschedule : undefined}
      />
      <EditAppointmentDrawer
        appointment={editing}
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
      />
    </div>
  );
}
