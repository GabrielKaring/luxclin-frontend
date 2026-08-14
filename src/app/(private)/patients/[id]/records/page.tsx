import { MedicalRecordsScreen } from "@/features/medical-records/components/MedicalRecordsScreen";
import { requireSession } from "@/shared/lib/require-session";
import { LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasMedicalRecordsRole, hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Prontuário · LuxClin" };

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ appointment?: string }>;
}

export default async function Page({ params, searchParams }: Readonly<PageProps>) {
  const { id: patientId } = await params;
  const { appointment } = await searchParams;
  const result = await requireSession();

  if (result.status === "unavailable") {
    return (
      <div className="flex flex-col gap-5 p-6">
        <LuxPageHeader title="Prontuário do paciente" />
        <LuxProfileUnavailable />
      </div>
    );
  }

  const user = result.status === "ok" ? result.user : null;

  return (
    <MedicalRecordsScreen
      patientId={patientId}
      appointmentId={appointment ?? ""}
      canView={hasMedicalRecordsRole(user?.roles)}
      canManageLgpd={hasPrivilegedRole(user?.roles)}
    />
  );
}
