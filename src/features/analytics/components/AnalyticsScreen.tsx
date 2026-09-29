import { LuxAccessDenied, LuxPageHeader } from "@/shared/ui";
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
        <LuxAccessDenied message="Você não tem acesso a esta área." />
      </div>
    );
  }

  return <AnalyticsView initialClientId={initialClientId} />;
}
