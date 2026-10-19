import type { AgeBandRecommendation } from "@/shared/types/analytics";
import { ageBandProfileTitle } from "../lib/recommendation";
import { RecommendationList } from "./RecommendationList";
import { RecommendationResultHeader } from "./RecommendationResultHeader";

interface AgeBandRecommendationResultProps {
  recommendation: AgeBandRecommendation;
}

export function AgeBandRecommendationResult({
  recommendation,
}: Readonly<AgeBandRecommendationResultProps>) {
  return (
    <div className="space-y-3">
      <RecommendationResultHeader
        title={ageBandProfileTitle(recommendation.age_band)}
        featureDate={recommendation.feature_date}
        lowConfidence={recommendation.low_confidence}
      />
      <RecommendationList recommendations={recommendation.recommendations} />
    </div>
  );
}
