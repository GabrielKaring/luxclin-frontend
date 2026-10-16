"use client";

import { useState } from "react";
import { Search, SearchX, UserPlus, Users } from "lucide-react";
import {
  Button,
  Input,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPageHeader,
  LuxPagination,
  LuxRetryButton,
  LuxSegmentedControl,
  LuxTable,
  LuxTableSkeleton,
  LuxTd,
  LuxTh,
  LuxTr,
} from "@/shared/ui";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { cn } from "@/shared/lib/utils";
import { useSearchFilter } from "@/shared/hooks/useSearchFilter";
import { useCan } from "@/shared/providers/permissions-provider";
import { useClients } from "../hooks/useClients";
import { ClientCardList } from "./ClientCardList";
import { ClientFormDrawer } from "./ClientFormDrawer";
import { ClientRow } from "./ClientRow";

type ActiveFilter = "all" | "active" | "inactive";

const FILTERS: { key: ActiveFilter; label: string; value: boolean | null }[] = [
  { key: "all", label: "Todos", value: null },
  { key: "active", label: "Ativos", value: true },
  { key: "inactive", label: "Inativos", value: false },
];

const FILTER_OPTIONS = FILTERS.map((f) => ({ value: f.key, label: f.label }));

const COLUMNS = ["Paciente", "Contato", "Sessões", "Última visita"];

const COLUMN_COUNT = COLUMNS.length + 1;

export function ClientsPage() {
  const { search, setSearch, debouncedSearch, page, setPage, clearSearch } = useSearchFilter();
  const [filter, setFilter] = useState<ActiveFilter>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const hydrated = useHydrated();
  const canCreate = useCan("patients.create");
  const listsWholeClinic = useCan("patients.view");
  const hasFullAccess = useCan("medical-records.full-access");
  const attendedOnly = !listsWholeClinic && !hasFullAccess;

  const activeValue = FILTERS.find((f) => f.key === filter)!.value;
  const { data, isLoading, isError, isFetching, refetch } = useClients(
    debouncedSearch,
    activeValue,
    page
  );
  const clients = isLoading ? [] : (data?.data ?? []);
  const hasClients = clients.length > 0;

  return (
    <div>
      <LuxPageHeader
        title="Pacientes"
        subtitle={
          attendedOnly
            ? "Busque os pacientes que você já atendeu"
            : "Cadastre, busque e gerencie os pacientes da clínica"
        }
        actions={
          canCreate && (
            <Button disabled={!hydrated} onClick={() => setDrawerOpen(true)}>
              <UserPlus className="size-4" />
              Novo paciente
            </Button>
          )
        }
      />

      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-neutral-400 pointer-events-none" />
            <Input
              placeholder="Buscar por nome, CPF ou telefone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <LuxSegmentedControl
            label="Filtrar pacientes por situação"
            value={filter}
            options={FILTER_OPTIONS}
            onValueChange={(value) => {
              setFilter(value);
              setPage(1);
            }}
          />
        </div>

        {isError && (
          <LuxLoadFailed
            title="Não foi possível carregar os pacientes"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {!isError && hasClients && <ClientCardList clients={clients} />}

        {!isError && (
          <div className={cn(hasClients && "hidden md:block")}>
            <LuxTable label="Pacientes">
              <thead className="hidden md:table-header-group">
                <tr>
                  {COLUMNS.map((column) => (
                    <LuxTh key={column}>{column}</LuxTh>
                  ))}
                  <LuxTh aria-hidden className="w-10" />
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <LuxTableSkeleton label="Carregando pacientes" columns={COLUMN_COUNT} />
                )}

                {!isLoading && data?.data.length === 0 && (
                  <LuxTr>
                    <LuxTd colSpan={COLUMN_COUNT} className="p-0">
                      <ClientsEmptyState
                        search={debouncedSearch}
                        attendedOnly={attendedOnly}
                        canCreate={canCreate}
                        onClearSearch={clearSearch}
                        onCreate={() => setDrawerOpen(true)}
                      />
                    </LuxTd>
                  </LuxTr>
                )}

                {clients.map((client) => <ClientRow key={client.id} client={client} />)}
              </tbody>
            </LuxTable>
          </div>
        )}

        {!isError && data && data.data.length > 0 && (
          <LuxPagination
            page={data.meta.current_page}
            lastPage={data.meta.last_page}
            perPage={data.meta.per_page}
            total={data.meta.total}
            itemLabel="pacientes"
            busy={isFetching}
            onPageChange={setPage}
          />
        )}
      </div>

      {canCreate && <ClientFormDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />}
    </div>
  );
}

function ClientsEmptyState({
  search,
  attendedOnly,
  canCreate,
  onClearSearch,
  onCreate,
}: Readonly<{
  search: string;
  attendedOnly: boolean;
  canCreate: boolean;
  onClearSearch: () => void;
  onCreate: () => void;
}>) {
  if (search) {
    return (
      <LuxEmptyState
        icon={<SearchX className="size-6" />}
        title="Nenhum paciente encontrado"
        message={`Nenhum paciente corresponde a “${search}”.`}
        action={
          <Button variant="outline" onClick={onClearSearch}>
            Limpar busca
          </Button>
        }
      />
    );
  }

  if (attendedOnly) {
    return (
      <LuxEmptyState
        icon={<Users className="size-6" />}
        title="Nenhum paciente atendido ainda"
        message="Aqui aparecem os pacientes que você já atendeu. Eles entram na lista quando um atendimento seu com eles começa."
      />
    );
  }

  return (
    <LuxEmptyState
      icon={<Users className="size-6" />}
      title="Nenhum paciente encontrado"
      message="O cadastro do paciente é o que liga agenda, prontuário e histórico de atendimento."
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
