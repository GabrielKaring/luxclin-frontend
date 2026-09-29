"use client";

import type { AgeBand } from "@/shared/types/analytics";
import { useAgeBandPropensity } from "../hooks/useAgeBandPropensity";
import { useAgeBands } from "../hooks/useAgeBands";
import { AgeBandRecommendationResult } from "./AgeBandRecommendationResult";
import { AgeBandSelect, AgeBandSelectSkeleton } from "./AgeBandSelect";
import {
  RecommendationFailure,
  RecommendationPrompt,
  RecommendationSkeleton,
} from "./RecommendationStates";

interface AgeBandRecommendationPanelProps {
  value: AgeBand | null;
  onValueChange: (band: AgeBand) => void;
}

export function AgeBandRecommendationPanel({
  value,
  onValueChange,
}: Readonly<AgeBandRecommendationPanelProps>) {
  const bands = useAgeBands();

  if (bands.isError) {
    return (
      <RecommendationFailure
        error={bands.error}
        isFetching={bands.isFetching}
        onRetry={bands.refetch}
      />
    );
  }

  if (!bands.data) return <AgeBandSelectSkeleton />;

  return (
    <div className="space-y-5">
      <AgeBandSelect bands={bands.data} value={value} onValueChange={onValueChange} />

      {value ? (
        <SelectedAgeBandRecommendation band={value} />
      ) : (
        <RecommendationPrompt message="Selecione uma faixa etária para ver o perfil da clínica." />
      )}
    </div>
  );
}

function SelectedAgeBandRecommendation({ band }: Readonly<{ band: AgeBand }>) {
  const propensity = useAgeBandPropensity(band);

  if (propensity.data) return <AgeBandRecommendationResult recommendation={propensity.data} />;

  if (propensity.isError) {
    return (
      <RecommendationFailure
        error={propensity.error}
        isFetching={propensity.isFetching}
        onRetry={propensity.refetch}
      />
    );
  }

  return <RecommendationSkeleton label="Carregando as recomendações" />;
}
