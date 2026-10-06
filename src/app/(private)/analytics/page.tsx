import { AnalyticsView } from "@/features/analytics/components/AnalyticsView";
import { ACCESS_DENIED_MESSAGE } from "@/features/analytics/lib/recommendation";
import { can } from "@/shared/lib/can";
import { requireSession } from "@/shared/lib/require-session";
import {
  LuxAccessDenied,
  LuxAccessUnconfirmed,
  LuxPageHeader,
  LuxProfileUnavailable,
} from "@/shared/ui";

export const metadata = { title: "Recomendações · Luxclin" };

const TITLE = "Recomendações";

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
        <LuxPageHeader title={TITLE} />
        <LuxAccessUnconfirmed />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxProfileUnavailable />
      </div>
    );
  }

  if (!can(result.user.permissions, "analytics.view")) {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxAccessDenied message={ACCESS_DENIED_MESSAGE} />
      </div>
    );
  }

  return <AnalyticsView initialClientId={singleParam(params.client)} />;
}
