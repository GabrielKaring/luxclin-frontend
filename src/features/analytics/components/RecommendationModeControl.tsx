"use client";

import { LuxSegmentedControl } from "@/shared/ui";
import { RECOMMENDATION_MODES, type RecommendationMode } from "../lib/recommendation";

interface RecommendationModeControlProps {
  value: RecommendationMode;
  onValueChange: (mode: RecommendationMode) => void;
}

export function RecommendationModeControl({
  value,
  onValueChange,
}: Readonly<RecommendationModeControlProps>) {
  return (
    <LuxSegmentedControl
      label="Tipo de recomendação"
      value={value}
      options={RECOMMENDATION_MODES}
      onValueChange={onValueChange}
    />
  );
}
