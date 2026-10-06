import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LuxAccessDenied, LuxPageHeader } from "@/shared/ui";
import { MedicalRecordsView } from "./MedicalRecordsView";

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
      <LuxAccessDenied message="Seu perfil não tem acesso ao prontuário dos pacientes. Fale com um administrador da clínica se precisar dele." />
    </div>
  );
}

function BackToPatient({ patientId }: Readonly<{ patientId: string }>) {
  return (
    <Link
      href={`/patients/${patientId}`}
      className="mb-6 inline-flex items-center gap-1.5 text-body-sm text-neutral-600 hover:text-neutral-800"
    >
      <ArrowLeft className="size-4" />
      Voltar para o paciente
    </Link>
  );
}
