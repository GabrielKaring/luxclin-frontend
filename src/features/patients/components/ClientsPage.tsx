"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, UserPlus, Phone } from "lucide-react";
import {
  Button,
  Input,
  LuxAvatar,
  LuxBadge,
  LuxEmptyState,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
  LuxPageHeader,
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
          <div className="flex gap-1.5">
            {FILTERS.map((f) => (
              <Button
                key={f.key}
                size="sm"
                variant={filter === f.key ? "default" : "outline"}
                onClick={() => {
                  setFilter(f.key);
                  setPage(1);
                }}
              >
                {f.label}
              </Button>
            ))}
          </div>
        </div>

        {isLoading && <LuxListSkeleton label="Carregando pacientes" />}
        {isError && (
          <LuxLoadFailed
            title="Não foi possível carregar os pacientes"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {!isLoading && !isError && data?.data.length === 0 && (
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
        )}

        {data && data.data.length > 0 && (
          <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-white shadow-sm">
            {data.data.map((client, index) => (
              <ClientRow key={client.id} client={client} colorIndex={index} />
            ))}
          </ul>
        )}

        {data && data.meta.last_page > 1 && (
          <div className="flex items-center justify-between text-sm text-neutral-600">
            <span>
              Página {data.meta.current_page} de {data.meta.last_page} — {data.meta.total} pacientes
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.meta.last_page}
                onClick={() => setPage((p) => p + 1)}
              >
                Próxima
              </Button>
            </div>
          </div>
        )}
      </div>

      <ClientFormDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
    </div>
  );
}

function ClientRow({ client, colorIndex }: Readonly<{ client: Client; colorIndex: number }>) {
  return (
    <li>
      <Link
        href={`/patients/${client.id}`}
        className="flex items-center gap-3 px-4 py-3 hover:bg-neutral-50 transition-colors"
      >
        <LuxAvatar name={client.full_name} color={AVATAR_COLORS[colorIndex % AVATAR_COLORS.length]} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="font-medium truncate">{client.full_name}</p>
            {!client.is_active && <LuxBadge variant="danger">Inativo</LuxBadge>}
          </div>
          <p className="text-body-sm text-neutral-600 truncate">{client.cpf ?? "CPF não informado"}</p>
        </div>
        {client.phone && (
          <span className="hidden sm:flex items-center gap-1.5 text-body-sm text-neutral-600">
            <Phone className="size-3.5" />
            {client.phone}
          </span>
        )}
      </Link>
    </li>
  );
}
