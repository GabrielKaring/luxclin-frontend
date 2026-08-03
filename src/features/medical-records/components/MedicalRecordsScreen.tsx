import { LuxAccessDenied, LuxPageHeader } from "@/shared/ui";
import { MedicalRecordsView } from "./MedicalRecordsView";

interface MedicalRecordsScreenProps {
  patientId: string;
  appointmentId: string;
  canView: boolean;
  canManageLgpd?: boolean;
}

export function MedicalRecordsScreen({
  patientId,
  appointmentId,
  canView,
  canManageLgpd,
}: Readonly<MedicalRecordsScreenProps>) {
  if (!canView) {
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
      appointmentId={appointmentId}
      canManageLgpd={canManageLgpd}
    />
  );
}
