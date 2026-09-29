import { AnalyticsScreen } from "@/features/analytics/components/AnalyticsScreen";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";
import { hasPrivilegedRole } from "@/shared/types/user";

export const metadata = { title: "Recomendações · Luxclin" };

interface AnalyticsPageProps {
  searchParams: Promise<{ client?: string | string[] }>;
}

function singleParam(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;

  return first?.trim() || undefined;
}

export default async function AnalyticsPage({ searchParams }: Readonly<AnalyticsPageProps>) {
  const [result, params] = await Promise.all([requireSession(), searchParams]);

  if (result.status === "forbidden") {
    return (
      <div>
        <LuxPageHeader title="Recomendações" />
        <LuxAccessUnconfirmed />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title="Recomendações" />
        <LuxProfileUnavailable />
      </div>
    );
  }

  return (
    <AnalyticsScreen
      canView={hasPrivilegedRole(result.user.roles)}
      initialClientId={singleParam(params.client)}
    />
  );
}
