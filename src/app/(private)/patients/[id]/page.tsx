import { ClientProfile } from "@/features/patients/components/ClientProfile";
import { PatientTimeline } from "@/features/medical-records/components/PatientTimeline";
import { getCurrentUser } from "@/shared/lib/get-current-user";
import { hasMedicalRecordsRole, hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Cliente · LuxClin" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();

  return (
    <ClientProfile
      clientId={id}
      canDeactivate={hasPrivilegedRole(user?.roles)}
      recordSlot={hasMedicalRecordsRole(user?.roles) ? <PatientTimeline patientId={id} /> : undefined}
    />
  );
}
