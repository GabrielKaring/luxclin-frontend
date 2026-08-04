import { MedicalRecordsScreen } from "@/features/medical-records/components/MedicalRecordsScreen";
import { getCurrentUser } from "@/shared/lib/get-current-user";
import { hasMedicalRecordsRole, hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Prontuário · LuxClin" };

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ appointment?: string }>;
}

export default async function Page({ params, searchParams }: Readonly<PageProps>) {
  const { id: patientId } = await params;
  const { appointment } = await searchParams;
  const user = await getCurrentUser();

  return (
    <MedicalRecordsScreen
      patientId={patientId}
      appointmentId={appointment ?? ""}
      canView={hasMedicalRecordsRole(user?.roles)}
      canManageLgpd={hasPrivilegedRole(user?.roles)}
    />
  );
}
