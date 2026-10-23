import { UserPlus, Users } from "lucide-react";
import { Button, LuxEmptyState } from "@/shared/ui";

interface ClientsEmptyStateProps {
  search: string;
  filterLabel?: string;
  attendedOnly: boolean;
  canCreate: boolean;
  onClearSearch: () => void;
  onCreate: () => void;
}

function noResultsMessage(search: string, filterLabel?: string): string {
  if (search) return `Nenhum paciente corresponde a “${search}”.`;

  return `Nenhum paciente em “${filterLabel}”.`;
}

export function ClientsEmptyState({
  search,
  filterLabel,
  attendedOnly,
  canCreate,
  onClearSearch,
  onCreate,
}: Readonly<ClientsEmptyStateProps>) {
  if (search || filterLabel) {
    return (
      <LuxEmptyState
        variant="no-results"
        title="Nenhum paciente encontrado"
        message={noResultsMessage(search, filterLabel)}
        onClearSearch={onClearSearch}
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

  if (attendedOnly) {
    return (
      <LuxEmptyState
        variant="first-use"
        icon={<Users />}
        title="Nenhum paciente atendido ainda"
        message="Aqui aparecem os pacientes que você já atendeu. Eles entram na lista quando um atendimento seu com eles começa."
      />
    );
  }

  return (
    <LuxEmptyState
      variant="first-use"
      icon={<Users />}
      title={
        canCreate
          ? "Cadastre o primeiro paciente e o histórico dele começa aqui"
          : "A clínica ainda não tem pacientes cadastrados"
      }
      message="O cadastro liga agenda, prontuário e cada atendimento ao mesmo paciente."
      action={
        canCreate && (
          <Button onClick={onCreate}>
            <UserPlus className="size-4" />
            Cadastrar paciente
          </Button>
        )
      }
    />
  );
}
