"use client";

import { useState } from "react";
import { Pencil, SearchX, Trash2, Wrench } from "lucide-react";
import {
  Button,
  Input,
  LuxConfirmDialog,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPagination,
  LuxRetryButton,
  LuxTable,
  LuxTableSkeleton,
  LuxTd,
  LuxTh,
  LuxToggle,
  LuxTr,
} from "@/shared/ui";
import { useSearchFilter } from "@/shared/hooks/useSearchFilter";
import type { Equipment } from "@/shared/types/equipment";
import {
  useActivateEquipment,
  useDeactivateEquipment,
  useDeleteEquipment,
  useEquipment,
} from "../hooks/useEquipment";
import { EquipmentFormDrawer } from "./EquipmentFormDrawer";

const COLUMNS = ["Nome", "Modelo", "Nº série", "Sala", "Sessões", "Ativo", "Ações"];

export function EquipmentPanel({ onCreate }: Readonly<{ onCreate: () => void }>) {
  const { search, setSearch, debouncedSearch, page, setPage, clearSearch } =
    useSearchFilter();
  const [drawerEquipment, setDrawerEquipment] = useState<Equipment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Equipment | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useEquipment(debouncedSearch, page);
  const deactivate = useDeactivateEquipment();
  const activate = useActivateEquipment();
  const deleteEquipment = useDeleteEquipment();

  const togglingId = [deactivate, activate].find((mutation) => mutation.isPending)?.variables ?? null;

  function toggleActive(equipment: Equipment) {
    const mutation = equipment.is_active ? deactivate : activate;
    mutation.mutate(equipment.id);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    const succeeded = await deleteEquipment.mutateAsync(deleteTarget.id).then(
      () => true,
      () => false,
    );
    if (succeeded) setDeleteTarget(null);
  }

  return (
    <div className="space-y-6">
      <Input
        placeholder="Buscar por nome..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />

      <LuxTable label="Equipamentos da clínica">
        <thead>
          <tr>
            {COLUMNS.map((column, index) => (
              <LuxTh
                key={column}
                className={index === COLUMNS.length - 1 ? "text-right" : undefined}
              >
                {column}
              </LuxTh>
            ))}
          </tr>
        </thead>
        <tbody>
          {isLoading && <LuxTableSkeleton label="Carregando equipamentos" columns={COLUMNS.length} />}

          {isError && (
            <LuxTr>
              <LuxTd colSpan={COLUMNS.length} className="p-0">
                <LuxLoadFailed
                  title="Não foi possível carregar os equipamentos"
                  action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
                />
              </LuxTd>
            </LuxTr>
          )}

          {!isLoading && !isError && data?.data.length === 0 && (
            <LuxTr>
              <LuxTd colSpan={COLUMNS.length} className="p-0">
                {debouncedSearch ? (
                  <LuxEmptyState
                    icon={<SearchX className="size-6" />}
                    title="Nenhum equipamento encontrado"
                    message={`Nenhum equipamento corresponde a “${debouncedSearch}”.`}
                    action={
                      <Button variant="outline" onClick={clearSearch}>
                        Limpar busca
                      </Button>
                    }
                  />
                ) : (
                  <LuxEmptyState
                    icon={<Wrench className="size-6" />}
                    title="Nenhum equipamento cadastrado"
                    message="Cadastre os equipamentos para saber o que cada sala tem disponível na hora de agendar."
                    action={<Button onClick={onCreate}>Novo equipamento</Button>}
                  />
                )}
              </LuxTd>
            </LuxTr>
          )}

          {!isError &&
            data?.data.map((equipment) => (
              <LuxTr key={equipment.id} className="hover:bg-neutral-50">
                <LuxTd className="font-medium">{equipment.name}</LuxTd>
                <LuxTd className="text-neutral-600">{equipment.model ?? "—"}</LuxTd>
                <LuxTd className="text-neutral-600">{equipment.serial_number ?? "—"}</LuxTd>
                <LuxTd className="text-neutral-600">{equipment.room?.name ?? "Portátil"}</LuxTd>
                <LuxTd className="lux-num text-neutral-600">{equipment.sessions_count}</LuxTd>
                <LuxTd>
                  <LuxToggle
                    checked={equipment.is_active}
                    disabled={equipment.id === togglingId}
                    label={`Equipamento ativo: ${equipment.name}`}
                    onCheckedChange={() => toggleActive(equipment)}
                  />
                </LuxTd>
                <LuxTd className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Editar ${equipment.name}`}
                      disabled={equipment.id === togglingId}
                      onClick={() => setDrawerEquipment(equipment)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir ${equipment.name}`}
                      className="text-danger-fg hover:text-danger-fg"
                      disabled={equipment.id === togglingId}
                      onClick={() => setDeleteTarget(equipment)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </LuxTd>
              </LuxTr>
            ))}
        </tbody>
      </LuxTable>

      {!isError && data && data.data.length > 0 && (
        <LuxPagination
          page={data.meta.current_page}
          lastPage={data.meta.last_page}
          perPage={data.meta.per_page}
          total={data.meta.total}
          itemLabel="equipamentos"
          busy={isFetching}
          onPageChange={setPage}
        />
      )}

      {drawerEquipment && (
        <EquipmentFormDrawer
          equipment={drawerEquipment}
          onClose={() => setDrawerEquipment(null)}
        />
      )}
      <LuxConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir equipamento"
        description={
          <>
            O equipamento <strong>{deleteTarget?.name}</strong> sai do cadastro e deixa de aparecer
            nos procedimentos que o exigem. Os atendimentos já registrados com ele são preservados.
            Para apenas tirá-lo de circulação, use a chave de ativo.
          </>
        }
        confirmLabel="Excluir"
        pendingLabel="Excluindo..."
        destructive
        pending={deleteEquipment.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
