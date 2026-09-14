"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, UserPlus } from "lucide-react";
import {
  Button,
  Input,
  LuxAvatar,
  LuxBadge,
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
  AVATAR_COLORS,
} from "@/shared/ui";
import { useHydrated } from "@/shared/hooks/useHydrated";
import type { Client } from "@/shared/types/client";
import { useClients } from "../hooks/useClients";
import { ClientFormDrawer } from "./ClientFormDrawer";

type ActiveFilter = "all" | "active" | "inactive";

const FILTERS: { key: ActiveFilter; label: string; value: boolean | null }[] = [
  { key: "all", label: "Todos", value: null },
  { key: "active", label: "Ativos", value: true },
  { key: "inactive", label: "Inativos", value: false },
];

const FILTER_OPTIONS = FILTERS.map((f) => ({ value: f.key, label: f.label }));

const COLUMNS = ["Paciente", "Contato", "CPF"];

export function ClientsPage() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [filter, setFilter] = useState<ActiveFilter>("all");
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const hydrated = useHydrated();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [search]);

  const activeValue = FILTERS.find((f) => f.key === filter)!.value;
  const { data, isLoading, isError, isFetching, refetch } = useClients(debounced, activeValue, page);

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
                {COLUMNS.map((column) => (
                  <LuxTh key={column}>{column}</LuxTh>
                ))}
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <LuxTableSkeleton label="Carregando pacientes" columns={COLUMNS.length} />
              )}

              {!isLoading && data?.data.length === 0 && (
                <LuxTr>
                  <LuxTd colSpan={COLUMNS.length} className="p-0">
                    <LuxEmptyState
                      title="Nenhum paciente encontrado"
                      message={
                        debounced
                          ? "Tente ajustar a busca ou cadastrar um novo paciente."
                          : "Cadastre o primeiro paciente da clínica."
                      }
                      action={
                        <Button onClick={() => setDrawerOpen(true)}>
                          <UserPlus className="size-4" />
                          Novo paciente
                        </Button>
                      }
                    />
                  </LuxTd>
                </LuxTr>
              )}

              {!isLoading &&
                data?.data.map((client, index) => (
                  <ClientRow key={client.id} client={client} colorIndex={index} />
                ))}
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
            onPageChange={setPage}
          />
        )}
      </div>

      <ClientFormDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}

function ClientRow({ client, colorIndex }: Readonly<{ client: Client; colorIndex: number }>) {
  return (
    <LuxTr className="relative hover:bg-neutral-50 focus-within:bg-neutral-50">
      <LuxTd>
        <div className="flex items-center gap-3">
          <LuxAvatar name={client.full_name} color={AVATAR_COLORS[colorIndex % AVATAR_COLORS.length]} />
          <div className="min-w-0 max-w-xs flex-1">
            <div className="flex items-center gap-2">
              <Link
                href={`/patients/${client.id}`}
                className="min-w-0 truncate font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {client.full_name}
              </Link>
              {!client.is_active && (
                <LuxBadge variant="danger" className="shrink-0">
                  Inativo
                </LuxBadge>
              )}
            </div>
            <p className="text-caption">
              {client.age !== null ? `${client.age} anos` : "Idade não informada"}
            </p>
          </div>
        </div>
      </LuxTd>
      <LuxTd>
        {client.phone ? (
          <p className="lux-num">{client.phone}</p>
        ) : (
          <p className="text-neutral-600">Telefone não informado</p>
        )}
        {client.email && <p className="text-caption max-w-xs truncate">{client.email}</p>}
      </LuxTd>
      <LuxTd className="lux-num text-neutral-600">{client.cpf ?? "Não informado"}</LuxTd>
    </LuxTr>
  );
}
