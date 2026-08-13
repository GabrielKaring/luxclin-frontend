import { AgendaView } from "@/features/appointments/components/AgendaView";
import { getCurrentUserResult } from "@/shared/lib/get-current-user";
import { LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasMedicalRecordsRole, hasSchedulingRole } from "@/shared/types/user";

export default async function AppointmentsPage() {
  const result = await getCurrentUserResult();

  if (result.status === "unavailable") {
    return (
      <div className="flex flex-col gap-4">
        <LuxPageHeader title="Agenda" />
        <LuxProfileUnavailable />
      </div>
    );
  }

  const user = result.status === "ok" ? result.user : null;

  return (
    <AgendaView
      canManage={hasSchedulingRole(user?.roles)}
      canOpenMedicalRecord={hasMedicalRecordsRole(user?.roles)}
    />
  );
}
