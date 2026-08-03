import { MedicalRecordsView } from "@/features/medical-records/components/MedicalRecordsView";
import { getCurrentUser } from "@/shared/lib/get-current-user";
import { hasMedicalRecordsRole, hasPrivilegedRole } from "@/shared/types/user";
import { LuxAccessDenied, LuxPageHeader } from "@/shared/ui";

interface MedicalRecordsPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ appointment?: string; status?: string }>;
}

export default async function MedicalRecordsPage({ params, searchParams }: MedicalRecordsPageProps) {
  const { id: patientId } = await params;
  const { appointment, status } = await searchParams;

  const user = await getCurrentUser();

  if (!hasMedicalRecordsRole(user?.roles)) {
    return (
      <div className="flex flex-col gap-5 p-6">
        <LuxPageHeader title="Prontuário do paciente" />
        <LuxAccessDenied message="Seu perfil não tem acesso ao prontuário dos pacientes. Fale com um administrador da clínica se precisar dele." />
      </div>
    );
  }

  return (
    <MedicalRecordsView
      patientId={patientId}
      appointmentId={appointment ?? ""}
      appointmentStatus={status}
      canManageLgpd={hasPrivilegedRole(user?.roles)}
    />
  );
}
