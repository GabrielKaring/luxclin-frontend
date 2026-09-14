import { ClientProfile } from "@/features/patients/components/ClientProfile";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxProfileUnavailable } from "@/shared/ui";
import { hasMedicalRecordsRole, hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Paciente · LuxClin" };

export default async function Page({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const result = await requireSession();

  if (result.status === "forbidden") return <LuxAccessUnconfirmed />;

  if (result.status === "unavailable") return <LuxProfileUnavailable />;

  const { roles } = result.user;

  return (
    <ClientProfile
      clientId={id}
      canDeactivate={hasPrivilegedRole(roles)}
      canViewRecord={hasMedicalRecordsRole(roles)}
    />
  );
}
