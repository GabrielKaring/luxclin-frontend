import { MedicalRecordsView } from "@/features/medical-records/components/MedicalRecordsView";

interface MedicalRecordsPageProps {
  params: Promise<{ patientId: string }>;
  searchParams: Promise<{ appointment?: string; status?: string }>;
}

export default async function MedicalRecordsPage({ params, searchParams }: MedicalRecordsPageProps) {
  const { patientId } = await params;
  const { appointment, status } = await searchParams;

  return <MedicalRecordsView patientId={patientId} appointmentId={appointment ?? ""} appointmentStatus={status} />;
}
