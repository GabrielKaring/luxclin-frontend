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
import { useSearchFilter } from "@/shared/hooks/useSearchFilter";
import { useClients } from "../hooks/useClients";
import { ClientFormDrawer } from "./ClientFormDrawer";
import { ClientRow } from "./ClientRow";

type ActiveFilter = "all" | "active" | "inactive";

const FILTERS: { key: ActiveFilter; label: string; value: boolean | null }[] = [
  { key: "all", label: "Todos", value: null },
  { key: "active", label: "Ativos", value: true },
  { key: "inactive", label: "Inativos", value: false },
];

const FILTER_OPTIONS = FILTERS.map((f) => ({ value: f.key, label: f.label }));

const COLUMNS = ["Paciente", "Contato", "Sessões", "Última visita", "Ações"];

const ACTIONS_COLUMN = COLUMNS.length - 1;

export function ClientsPage() {
  const { search, setSearch, debouncedSearch, page, setPage, clearSearch } = useSearchFilter();
  const [filter, setFilter] = useState<ActiveFilter>("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const hydrated = useHydrated();

  const activeValue = FILTERS.find((f) => f.key === filter)!.value;
  const { data, isLoading, isError, isFetching, refetch } = useClients(
    debouncedSearch,
    activeValue,
    page
  );

  return (
    <div>
      <LuxPageHeader
        title="Pacientes"
        subtitle="Cadastre, busque e gerencie os pacientes da clínica"
        actions={
          <Button disabled={!hydrated} onClick={() => setDrawerOpen(true)}>
            <UserPlus className="size-4" />
            Novo paciente
          </Button>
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

        {!isError && (
          <LuxTable label="Pacientes">
            <thead>
              <tr>
                {COLUMNS.map((column, index) =>
                  index === ACTIONS_COLUMN ? (
                    <LuxTh key={column} className="w-10">
                      <span className="sr-only">{column}</span>
                    </LuxTh>
                  ) : (
                    <LuxTh key={column}>{column}</LuxTh>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <LuxTableSkeleton label="Carregando pacientes" columns={COLUMNS.length} />
              )}

              {!isLoading && data?.data.length === 0 && (
                <LuxTr>
                  <LuxTd colSpan={COLUMNS.length} className="p-0">
                    {debouncedSearch ? (
                      <LuxEmptyState
                        icon={<SearchX className="size-6" />}
                        title="Nenhum paciente encontrado"
                        message={`Nenhum paciente corresponde a “${debouncedSearch}”.`}
                        action={
                          <Button variant="outline" onClick={clearSearch}>
                            Limpar busca
                          </Button>
                        }
                      />
                    ) : (
                      <LuxEmptyState
                        icon={<Users className="size-6" />}
                        title="Nenhum paciente encontrado"
                        message="O cadastro do paciente é o que liga agenda, prontuário e histórico de atendimento."
                        action={
                          <Button onClick={() => setDrawerOpen(true)}>
                            <UserPlus className="size-4" />
                            Cadastrar paciente
                          </Button>
                        }
                      />
                    )}
                  </LuxTd>
                </LuxTr>
              )}

              {!isLoading && data?.data.map((client) => <ClientRow key={client.id} client={client} />)}
            </tbody>
          </LuxTable>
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

      <ClientFormDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}
