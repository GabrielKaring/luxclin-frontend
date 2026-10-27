"use client";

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
  filterLabel?: string;
  onClearSearch: () => void;
  actions: ProfessionalActions;
}

function noResultsMessage(term: string, filterLabel?: string): string | undefined {
  if (term) return `Nenhum profissional corresponde a “${term}”.`;
  if (filterLabel) return `Nenhum profissional em “${filterLabel}”.`;

  return undefined;
}

export function ProfessionalsGrid({
  professionals,
  metrics,
  usesCommission,
  search,
  filterLabel,
  onClearSearch,
  actions,
}: Readonly<ProfessionalsGridProps>) {
  if (professionals.length === 0) {
    const term = search.trim();

    return (
      <LuxEmptyState
        variant="no-results"
        title="Nenhum profissional encontrado"
        message={noResultsMessage(term, filterLabel)}
        onClearSearch={term ? onClearSearch : undefined}
        action={
          filterLabel ? (
            <Button variant="outline" size="sm" onClick={onClearSearch}>
              Limpar filtros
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
