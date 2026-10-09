import { PatientRegistrationFlow } from "@/features/auth/components/PatientRegistrationFlow";
import { isUuid } from "@/shared/lib/uuid";

interface PatientRegisterPageProps {
  searchParams: Promise<{ clinic?: string | string[] }>;
}

export default async function PatientRegisterPage({
  searchParams,
}: Readonly<PatientRegisterPageProps>) {
  const { clinic: rawClinic } = await searchParams;
  const clinic = Array.isArray(rawClinic) ? rawClinic[0] : rawClinic;

  return (
    <PatientRegistrationFlow
      clinicId={isUuid(clinic) ? clinic : null}
      copyrightYear={new Date().getFullYear()}
    />
  );
}
