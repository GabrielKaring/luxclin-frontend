import { AgendaView } from "@/features/appointments/components/AgendaView";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasMedicalRecordsRole, hasSchedulingRole } from "@/shared/types/user";

export default async function AppointmentsPage() {
  const result = await requireSession();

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
      canOpenMedicalRecord={hasMedicalRecordsRole(roles)}
    />
  );
}
