import { Sparkles } from "lucide-react";
import type { ProcedureRecommendation } from "@/shared/types/analytics";
import { LuxEmptyState } from "@/shared/ui";
import { formatSharePercent } from "../lib/recommendation";

interface RecommendationListProps {
  recommendations: readonly ProcedureRecommendation[];
}

export function RecommendationList({ recommendations }: Readonly<RecommendationListProps>) {
  if (recommendations.length === 0) {
    return (
      <LuxEmptyState
        icon={<Sparkles className="size-6" />}
        title="Ainda não há dados suficientes para este recorte"
        message="Escolha outra paciente ou outra faixa etária."
      />
    );
  }

  return (
    <ol aria-label="Procedimentos recomendados" className="flex flex-col divide-y divide-neutral-100">
      {recommendations.map((recommendation, index) => (
        <li key={recommendation.procedure_id} className="flex items-start gap-3 py-3">
          <span
            aria-hidden
            className="lux-num flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-50 text-body-sm font-semibold text-primary-800"
          >
            {index + 1}
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-baseline justify-between gap-3">
              <h4 className="min-w-0 text-body font-semibold">
                {recommendation.procedure_name}
              </h4>
              <span className="lux-num shrink-0 text-body font-semibold text-neutral-800">
                {formatSharePercent(recommendation.evidence.share_percent)}
              </span>
            </div>
            <p className="text-body-sm text-neutral-600">{recommendation.evidence.summary}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
