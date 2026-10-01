"use client";

import { SearchX } from "lucide-react";
import { Button, LuxEmptyState } from "@/shared/ui";
import type { Professional } from "@/shared/types/professional";
import type { TeamMetrics } from "../hooks/useTeamMetrics";
import { cardMetrics, revenueById } from "../lib/metrics";
import type { ProfessionalActions } from "./ProfessionalActionsMenu";
import { ProfessionalCard } from "./ProfessionalCard";

interface ProfessionalsGridProps {
  professionals: readonly Professional[];
  metrics: TeamMetrics["current"];
  usesCommission: boolean;
  search: string;
  onClearSearch: () => void;
  actions: ProfessionalActions;
}

export function ProfessionalsGrid({
  professionals,
  metrics,
  usesCommission,
  search,
  onClearSearch,
  actions,
}: Readonly<ProfessionalsGridProps>) {
  if (professionals.length === 0) {
    const term = search.trim();

    return (
      <LuxEmptyState
        icon={<SearchX className="size-6" />}
        title="Nenhum profissional encontrado"
        message={term ? `Nenhum profissional corresponde a “${term}”.` : undefined}
        action={
          term ? (
            <Button variant="outline" onClick={onClearSearch}>
              Limpar busca
            </Button>
          ) : undefined
        }
      />
    );
  }

  const byId = revenueById(metrics.data);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {professionals.map((professional) => (
        <ProfessionalCard
          key={professional.id}
          professional={professional}
          metrics={metrics.isPending ? null : cardMetrics(byId.get(professional.id))}
          usesCommission={usesCommission}
          actions={actions}
        />
      ))}
    </div>
  );
}
