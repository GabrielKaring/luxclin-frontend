import { MedicalRecordsView } from "@/features/medical-records/components/MedicalRecordsView";
import { getCurrentUser } from "@/shared/lib/get-current-user";
import { hasPrivilegedRole } from "@/shared/types/user";

interface MedicalRecordsPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ appointment?: string; status?: string }>;
}

export default async function MedicalRecordsPage({ params, searchParams }: MedicalRecordsPageProps) {
  const { id: patientId } = await params;
  const { appointment, status } = await searchParams;

  const user = await getCurrentUser();

  return (
    <MedicalRecordsView
      patientId={patientId}
      appointmentId={appointment ?? ""}
      appointmentStatus={status}
      canManageLgpd={hasPrivilegedRole(user?.roles)}
    />
  );
}
