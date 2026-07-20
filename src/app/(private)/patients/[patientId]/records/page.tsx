import { MedicalRecordsView } from "@/features/medical-records/components/MedicalRecordsView";
import { serverApi } from "@/shared/api/server";

const PRIVILEGED_ROLES = ["admin", "owner"];

interface MeResponse {
  data: { roles?: string[] };
}

interface MedicalRecordsPageProps {
  params: Promise<{ patientId: string }>;
  searchParams: Promise<{ appointment?: string; status?: string }>;
}

export default async function MedicalRecordsPage({ params, searchParams }: MedicalRecordsPageProps) {
  const { patientId } = await params;
  const { appointment, status } = await searchParams;

  let canManageLgpd = false;
  try {
    const res = await serverApi("api/v1/me");
    if (res.ok) {
      const { data }: MeResponse = await res.json();
      canManageLgpd = (data.roles ?? []).some((role) => PRIVILEGED_ROLES.includes(role));
    }
  } catch {
    // O middleware já trata o redirecionamento quando não há sessão válida.
  }

  return (
    <MedicalRecordsView
      patientId={patientId}
      appointmentId={appointment ?? ""}
      appointmentStatus={status}
      canManageLgpd={canManageLgpd}
    />
  );
}
