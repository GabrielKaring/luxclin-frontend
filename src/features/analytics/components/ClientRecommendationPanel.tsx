"use client";

import { UserX } from "lucide-react";
import { useClient } from "@/shared/hooks/useClient";
import { useClientSearch } from "@/shared/hooks/useClientSearch";
import { ClientNotFoundError } from "@/shared/lib/clients/errors";
import { LuxClientSearch, LuxEmptyState, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import { useClientPropensity } from "../hooks/useClientPropensity";
import { ClientNextProcedureBlock } from "./ClientNextProcedureBlock";
import { ClientRecommendationResult } from "./ClientRecommendationResult";
import {
  RecommendationFailure,
  RecommendationPrompt,
  RecommendationSkeleton,
} from "./RecommendationStates";

export interface SelectedClient {
  id: string;
  name: string | null;
}

interface ClientRecommendationPanelProps {
  selected: SelectedClient | null;
  onSelect: (client: SelectedClient) => void;
}

export function ClientRecommendationPanel({
  selected,
  onSelect,
}: Readonly<ClientRecommendationPanelProps>) {
  const { search, setSearch, term, query } = useClientSearch();

  return (
    <div className="space-y-5">
      <LuxClientSearch
        search={search}
        onSearchChange={setSearch}
        term={term}
        results={query.data}
        isSearching={query.isLoading}
        isError={query.isError}
        onSelect={onSelect}
        selectedId={selected?.id}
      />

      {selected ? (
        <SelectedClientRecommendation key={selected.id} client={selected} />
      ) : (
        <RecommendationPrompt message="Busque a paciente pelo nome para ver as recomendações." />
      )}
    </div>
  );
}

function SelectedClientRecommendation({ client }: Readonly<{ client: SelectedClient }>) {
  const confirmation = useClient(client.name ? "" : client.id);
  const name = client.name ?? confirmation.data?.data.full_name ?? null;

  if (confirmation.error instanceof ClientNotFoundError) {
    return (
      <LuxEmptyState
        icon={<UserX className="size-6" />}
        title="Paciente não encontrada"
        message="Ela pode não existir nesta clínica. Busque a paciente pelo nome."
      />
    );
  }

  if (confirmation.isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar a paciente"
        action={
          <LuxRetryButton isFetching={confirmation.isFetching} onRetry={confirmation.refetch} />
        }
      />
    );
  }

  if (!name) return <RecommendationSkeleton label="Carregando a paciente" />;

  return (
    <div className="space-y-5">
      <ClientPropensity clientId={client.id} clientName={name} />
      <ClientNextProcedureBlock clientId={client.id} />
    </div>
  );
}

interface ClientPropensityProps {
  clientId: string;
  clientName: string;
}

function ClientPropensity({ clientId, clientName }: Readonly<ClientPropensityProps>) {
  const propensity = useClientPropensity(clientId);

  if (propensity.data) {
    return <ClientRecommendationResult clientName={clientName} recommendation={propensity.data} />;
  }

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
