import { AgendaView } from "@/features/appointments/components/AgendaView";
import { getCurrentUser } from "@/shared/lib/get-current-user";
import { hasMedicalRecordsRole, hasSchedulingRole } from "@/shared/types/user";

export default async function AppointmentsPage() {
  const user = await getCurrentUser();

  return (
    <AgendaView
      canManage={hasSchedulingRole(user?.roles)}
      canOpenMedicalRecord={hasMedicalRecordsRole(user?.roles)}
    />
  );
}
