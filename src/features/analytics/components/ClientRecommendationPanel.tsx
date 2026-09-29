"use client";

import { UserX } from "lucide-react";
import { useClient } from "@/shared/hooks/useClient";
import { useClientSearch } from "@/shared/hooks/useClientSearch";
import { ClientNotFoundError } from "@/shared/lib/clients/errors";
import { LuxClientSearch, LuxEmptyState } from "@/shared/ui";
import { useClientPropensity } from "../hooks/useClientPropensity";
import { ClientRecommendationResult } from "./ClientRecommendationResult";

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

      {selected && <SelectedClientRecommendation key={selected.id} client={selected} />}
    </div>
  );
}

function SelectedClientRecommendation({ client }: Readonly<{ client: SelectedClient }>) {
  const confirmation = useClient(client.name ? "" : client.id);
  const name = client.name ?? confirmation.data?.data.full_name ?? null;
  const propensity = useClientPropensity(name ? client.id : null);

  if (confirmation.error instanceof ClientNotFoundError) {
    return (
      <LuxEmptyState
        icon={<UserX className="size-6" />}
        title="Paciente não encontrada"
        message="Ela pode não existir nesta clínica. Busque a paciente pelo nome."
      />
    );
  }

  if (!name || !propensity.data) return null;

  return <ClientRecommendationResult clientName={name} recommendation={propensity.data} />;
}
