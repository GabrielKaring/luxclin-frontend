import { ClientProfile } from "@/features/patients/components/ClientProfile";
import { canAny } from "@/shared/lib/can";
import { requireSession } from "@/shared/lib/require-session";
import {
  LuxAccessDenied,
  LuxAccessUnconfirmed,
  LuxPageHeader,
  LuxProfileUnavailable,
} from "@/shared/ui";

export const metadata = { title: "Paciente · Luxclin" };

export default async function Page({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const result = await requireSession();

  if (result.status === "forbidden") return <LuxAccessUnconfirmed />;

  if (result.status === "unavailable") return <LuxProfileUnavailable />;

  if (!canAny(result.user.permissions, ["patients.view", "medical-records.view"])) {
    return (
      <div>
        <LuxPageHeader title="Paciente" />
        <LuxAccessDenied message="Seu perfil não tem acesso aos pacientes da clínica. Fale com um administrador da clínica se precisar dele." />
      </div>
    );
  }

  return <ClientProfile clientId={id} />;
}
