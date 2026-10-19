import {
  MedicalRecordsAccessDenied,
  MedicalRecordsScreen,
} from "@/features/medical-records/components/MedicalRecordsScreen";
import { can } from "@/shared/lib/can";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";

export const metadata = { title: "Prontuário · Luxclin" };

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ appointment?: string }>;
}

export default async function Page({ params, searchParams }: Readonly<PageProps>) {
  const { id: patientId } = await params;
  const { appointment } = await searchParams;
  const result = await requireSession();

  if (result.status === "forbidden") {
    return (
      <div>
        <LuxPageHeader title="Prontuário do paciente" />
        <LuxAccessUnconfirmed />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title="Prontuário do paciente" />
        <LuxProfileUnavailable />
      </div>
    );
  }

  if (!can(result.user.permissions, "medical-records.view")) {
    return <MedicalRecordsAccessDenied patientId={patientId} />;
  }

  return <MedicalRecordsScreen patientId={patientId} appointmentId={appointment ?? ""} />;
}
