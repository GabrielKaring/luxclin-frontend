import { AgendaView } from "@/features/appointments/components/AgendaView";
import { isCalendarDate } from "@/shared/lib/datetime";
import { requireSession } from "@/shared/lib/require-session";
import { isUuid } from "@/shared/lib/uuid";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasMedicalRecordsRole, hasPrivilegedRole, hasSchedulingRole } from "@/shared/types/user";

interface AppointmentsPageProps {
  searchParams: Promise<{ date?: string; appointment?: string; professional?: string }>;
}

export default async function AppointmentsPage({ searchParams }: Readonly<AppointmentsPageProps>) {
  const [result, params] = await Promise.all([requireSession(), searchParams]);

  if (result.status === "forbidden") {
    return (
      <div>
        <LuxPageHeader title="Agenda" />
        <LuxAccessUnconfirmed />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title="Agenda" />
        <LuxProfileUnavailable />
      </div>
    );
  }

  const { roles } = result.user;

  return (
    <AgendaView
      canManage={hasSchedulingRole(roles)}
      canFilterResources={hasPrivilegedRole(roles)}
      canOpenMedicalRecord={hasMedicalRecordsRole(roles)}
      initialDate={isCalendarDate(params.date) ? params.date : undefined}
      initialAppointmentId={params.appointment}
      initialProfessionalId={isUuid(params.professional) ? params.professional : undefined}
    />
  );
}
