import { RecordsAccessDenied } from "@/features/medical-records/components/RecordsAccessDenied";
import { SessionScreen } from "@/features/medical-records/components/session/SessionScreen";
import { can } from "@/shared/lib/can";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";

export const metadata = { title: "Atendimento · Luxclin" };

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string | string[] }>;
}

export default async function Page({ params, searchParams }: Readonly<PageProps>) {
  const [{ id }, { from }, result] = await Promise.all([params, searchParams, requireSession()]);

  if (result.status === "forbidden") {
    return (
      <div>
        <LuxPageHeader title="Atendimento" />
        <LuxAccessUnconfirmed />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title="Atendimento" />
        <LuxProfileUnavailable />
      </div>
    );
  }

  if (!can(result.user.permissions, "medical-records.view")) {
    return (
      <div>
        <LuxPageHeader title="Atendimento" />
        <RecordsAccessDenied />
      </div>
    );
  }

  return <SessionScreen appointmentId={id} fromPatient={from === "patient"} />;
}
