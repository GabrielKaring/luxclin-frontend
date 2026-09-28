import type { ClientRecommendation } from "@/shared/types/analytics";
import { clientProfileLabel } from "../lib/recommendation";
import { AgeNotice } from "./RecommendationNotices";
import { RecommendationList } from "./RecommendationList";
import { RecommendationResultHeader } from "./RecommendationResultHeader";

interface ClientRecommendationResultProps {
  clientName: string;
  recommendation: ClientRecommendation;
}

export function ClientRecommendationResult({
  clientName,
  recommendation,
}: Readonly<ClientRecommendationResultProps>) {
  return (
    <div className="space-y-3">
      <RecommendationResultHeader
        title={clientName}
        subtitle={clientProfileLabel(recommendation)}
        featureDate={recommendation.feature_date}
        lowConfidence={recommendation.low_confidence}
      />
      <AgeNotice
        missingAge={recommendation.missing_age}
        belowMinimumAge={recommendation.below_minimum_age}
      />
      {!recommendation.below_minimum_age && (
        <RecommendationList recommendations={recommendation.recommendations} />
      )}
    </div>
  );
}
