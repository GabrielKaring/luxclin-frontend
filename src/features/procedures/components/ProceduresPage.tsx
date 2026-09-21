"use client";

import { useState } from "react";
import { ClipboardList, SearchX, Trash2 } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import {
  Button,
  Card,
  Input,
  LuxBadge,
  LuxCardGridSkeleton,
  LuxConfirmDialog,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPageHeader,
  LuxPagination,
  LuxRetryButton,
  LuxToggle,
} from "@/shared/ui";
import { useSearchFilter } from "@/shared/hooks/useSearchFilter";
import type { Procedure } from "@/shared/types/procedure";
import {
  useActivateProcedure,
  useDeactivateProcedure,
  useDeleteProcedure,
  useProcedures,
} from "../hooks/useProcedures";
import { ProcedureFormDrawer } from "./ProcedureFormDrawer";

export function ProceduresPage() {
  const hydrated = useHydrated();
  const { search, setSearch, debouncedSearch, page, setPage, clearSearch } =
    useSearchFilter();
  const [showCreateDrawer, setShowCreateDrawer] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Procedure | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useProcedures(debouncedSearch, page);
  const deactivate = useDeactivateProcedure();
  const activate = useActivateProcedure();
  const deleteProcedure = useDeleteProcedure();

  const togglingId = deactivate.isPending
    ? deactivate.variables
    : activate.isPending
      ? activate.variables
      : null;

  function toggleActive(procedure: Procedure) {
    const mutation = procedure.is_active ? deactivate : activate;
    mutation.mutate(procedure.id);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    try {
      await deleteProcedure.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch {}
  }

  return (
    <div>
      <LuxPageHeader
        title="Procedimentos"
        subtitle="Gerencie os procedimentos oferecidos pela clínica."
        actions={
          <Button disabled={!hydrated} onClick={() => setShowCreateDrawer(true)}>
            Novo procedimento
          </Button>
        }
      />

      <div className="space-y-6">
        <Input
          placeholder="Buscar procedimento..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />

        {isLoading && <LuxCardGridSkeleton label="Carregando procedimentos" />}
        {isError && (
          <LuxLoadFailed
            title="Não foi possível carregar os procedimentos"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}
        {!isLoading &&
          !isError &&
          data?.data.length === 0 &&
          (debouncedSearch ? (
            <LuxEmptyState
              icon={<SearchX className="size-6" />}
              title="Nenhum procedimento encontrado"
              message={`Nenhum procedimento corresponde a “${debouncedSearch}”.`}
              action={
                <Button variant="outline" onClick={clearSearch}>
                  Limpar busca
                </Button>
              }
            />
          ) : (
            <LuxEmptyState
              icon={<ClipboardList className="size-6" />}
              title="Nenhum procedimento cadastrado"
              message="Os procedimentos são o que a clínica oferece: eles alimentam a agenda, o preço cobrado e a comissão do profissional."
              action={<Button onClick={() => setShowCreateDrawer(true)}>Novo procedimento</Button>}
            />
          ))}

        {!isError && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data?.data.map((procedure) => (
              <ProcedureCard
                key={procedure.id}
                procedure={procedure}
                busy={!hydrated || procedure.id === togglingId}
                onToggleActive={() => toggleActive(procedure)}
                onDelete={() => setDeleteTarget(procedure)}
              />
            ))}
          </div>
        )}

        {!isError && data && data.data.length > 0 && (
          <LuxPagination
            page={data.meta.current_page}
            lastPage={data.meta.last_page}
            perPage={data.meta.per_page}
            total={data.meta.total}
            itemLabel="procedimentos"
            busy={isFetching}
            onPageChange={setPage}
          />
        )}
      </div>

      {showCreateDrawer && <ProcedureFormDrawer onClose={() => setShowCreateDrawer(false)} />}

      <LuxConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir procedimento"
        description={
          <>
            O procedimento <strong>{deleteTarget?.name}</strong> sai do catálogo e não poderá mais
            ser agendado. Os atendimentos e as comissões já registrados com ele são preservados. Para
            apenas tirá-lo de circulação, use a chave de ativo.
          </>
        }
        confirmLabel="Excluir"
        pendingLabel="Excluindo..."
        destructive
        pending={deleteProcedure.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

interface ProcedureCardProps {
  procedure: Procedure;
  busy: boolean;
  onToggleActive: () => void;
  onDelete: () => void;
}

function formatCurrency(value: string) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(value)
  );
}

function ProcedureCard({
  procedure,
  busy,
  onToggleActive,
  onDelete,
}: Readonly<ProcedureCardProps>) {
  return (
    <Card className="p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-h2">{procedure.name}</h3>
        {!procedure.is_active && <LuxBadge variant="danger">Inativo</LuxBadge>}
      </div>
      <div className="text-sm text-neutral-600 space-y-1">
        <p>{procedure.duration_minutes} min · {formatCurrency(procedure.price)}</p>
        {procedure.description && <p className="line-clamp-2">{procedure.description}</p>}
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-2">
          <LuxToggle
            checked={procedure.is_active}
            disabled={busy}
            label={`Procedimento ativo: ${procedure.name}`}
            onCheckedChange={onToggleActive}
          />
          <span className="text-caption text-neutral-600">Ativo</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Excluir ${procedure.name}`}
          className="text-danger-fg hover:text-danger-fg"
          disabled={busy}
          onClick={onDelete}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </Card>
  );
}

