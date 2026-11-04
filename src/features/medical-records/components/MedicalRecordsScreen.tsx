import { LuxPageHeader } from "@/shared/ui";
import { BackToPatientLink } from "./BackToPatientLink";
import { MedicalRecordsView } from "./MedicalRecordsView";
import { RecordsAccessDenied } from "./RecordsAccessDenied";

interface MedicalRecordsScreenProps {
  patientId: string;
  appointmentId: string;
}

export function MedicalRecordsScreen({
  patientId,
  appointmentId,
}: Readonly<MedicalRecordsScreenProps>) {
  return (
    <div>
      <BackToPatient patientId={patientId} />
      <MedicalRecordsView patientId={patientId} appointmentId={appointmentId} />
    </div>
  );
}

export function MedicalRecordsAccessDenied({ patientId }: Readonly<{ patientId: string }>) {
  return (
    <div>
      <BackToPatient patientId={patientId} />
      <LuxPageHeader title="Prontuário do paciente" />
      <RecordsAccessDenied />
    </div>
  );
}

function BackToPatient({ patientId }: Readonly<{ patientId: string }>) {
  return <BackToPatientLink patientId={patientId} label="Voltar para o paciente" className="mb-6" />;
}
