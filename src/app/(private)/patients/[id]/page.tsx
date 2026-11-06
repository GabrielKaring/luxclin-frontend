import { ClientProfile } from "@/features/patients/components/ClientProfile";
import { ACCESS_DENIED_MESSAGE } from "@/features/patients/lib/accessDenied";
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
        <LuxAccessDenied message={ACCESS_DENIED_MESSAGE} />
      </div>
    );
  }

  return <ClientProfile clientId={id} />;
}
