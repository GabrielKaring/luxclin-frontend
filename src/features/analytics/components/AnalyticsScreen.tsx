import { LuxAccessDenied, LuxPageHeader } from "@/shared/ui";
import { ACCESS_DENIED_MESSAGE } from "../lib/recommendation";
import { AnalyticsView } from "./AnalyticsView";

interface AnalyticsScreenProps {
  canView: boolean;
  initialClientId?: string;
}

export function AnalyticsScreen({ canView, initialClientId }: Readonly<AnalyticsScreenProps>) {
  if (!canView) {
    return (
      <div>
        <LuxPageHeader title="Recomendações" />
        <LuxAccessDenied message={ACCESS_DENIED_MESSAGE} />
      </div>
    );
  }

  return <AnalyticsView initialClientId={initialClientId} />;
}
