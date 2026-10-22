"use client";

import { useState } from "react";
import { ClipboardList, SearchX } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { isAccessDenied } from "@/shared/lib/http-error";
import { useCan } from "@/shared/providers/permissions-provider";
import {
  AccessDeniedNotice,
  Button,
  Input,
  LuxCardGridSkeleton,
  LuxConfirmDialog,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPageHeader,
  LuxPagination,
  LuxRetryButton,
} from "@/shared/ui";
import { useSearchFilter } from "@/shared/hooks/useSearchFilter";
import type { Procedure } from "@/shared/types/procedure";
import {
  useActivateProcedure,
  useDeactivateProcedure,
  useDeleteProcedure,
  useProcedures,
} from "../hooks/useProcedures";
import { ProcedureCard } from "./ProcedureCard";
import { ProcedureFormDrawer } from "./ProcedureFormDrawer";

const TITLE = "Procedimentos";

export function ProceduresPage() {
  const hydrated = useHydrated();
  const canCreate = useCan("settings.manage-services");
  const { search, setSearch, debouncedSearch, page, setPage, clearSearch } =
    useSearchFilter();
  const [drawer, setDrawer] = useState<{ procedure?: Procedure } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Procedure | null>(null);

  const { data, error, isLoading, isError, isFetching, refetch } = useProcedures(
    debouncedSearch,
    page,
  );
  const deactivate = useDeactivateProcedure();
  const activate = useActivateProcedure();
  const deleteProcedure = useDeleteProcedure();

  const togglingId = [deactivate, activate].find((mutation) => mutation.isPending)?.variables ?? null;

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

  if (isError && isAccessDenied(error)) {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <AccessDeniedNotice
          error={error}
          message="Seu perfil não tem acesso aos procedimentos da clínica. Fale com um administrador se precisar dele."
        />
      </div>
    );
  }

  return (
    <div>
      <LuxPageHeader
        title={TITLE}
        subtitle="Gerencie os procedimentos oferecidos pela clínica."
        actions={
          canCreate && (
            <Button disabled={!hydrated} onClick={() => setDrawer({})}>
              Novo procedimento
            </Button>
          )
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
              action={
                canCreate ? (
                  <Button disabled={!hydrated} onClick={() => setDrawer({})}>
                    Novo procedimento
                  </Button>
                ) : undefined
              }
            />
          ))}

        {!isError && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data?.data.map((procedure) => (
              <ProcedureCard
                key={procedure.id}
                procedure={procedure}
                busy={procedure.id === togglingId}
                onToggleActive={() => toggleActive(procedure)}
                onEdit={() => setDrawer({ procedure })}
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

      {drawer && (
        <ProcedureFormDrawer procedure={drawer.procedure} onClose={() => setDrawer(null)} />
      )}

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
