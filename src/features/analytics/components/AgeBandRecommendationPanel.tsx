"use client";

import type { AgeBand } from "@/shared/types/analytics";
import { useAgeBandPropensity } from "../hooks/useAgeBandPropensity";
import { useAgeBands } from "../hooks/useAgeBands";
import { AgeBandRecommendationResult } from "./AgeBandRecommendationResult";
import { AgeBandSelect } from "./AgeBandSelect";

interface AgeBandRecommendationPanelProps {
  value: AgeBand | null;
  onValueChange: (band: AgeBand) => void;
}

export function AgeBandRecommendationPanel({
  value,
  onValueChange,
}: Readonly<AgeBandRecommendationPanelProps>) {
  const bands = useAgeBands();
  const propensity = useAgeBandPropensity(value);

  return (
    <div className="space-y-5">
      <AgeBandSelect
        bands={bands.data ?? []}
        value={value}
        onValueChange={onValueChange}
        disabled={!bands.data}
      />

      {value && propensity.data && (
        <AgeBandRecommendationResult recommendation={propensity.data} />
      )}
    </div>
  );
}
