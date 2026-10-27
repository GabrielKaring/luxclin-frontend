"use client";

import { useState } from "react";
import { Wrench } from "lucide-react";
import { cn } from "@/shared/lib/utils";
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
  LuxTr,
} from "@/shared/ui";
import { useSearchFilter } from "@/shared/hooks/useSearchFilter";
import { isAccessDenied } from "@/shared/lib/http-error";
import type { Equipment } from "@/shared/types/equipment";
import {
  useActivateEquipment,
  useDeactivateEquipment,
  useDeleteEquipment,
  useEquipment,
} from "../hooks/useEquipment";
import { useEquipmentOccupancy } from "../hooks/useEquipmentOccupancy";
import { useReportAccessDenied } from "../hooks/useReportAccessDenied";
import { occupancyStateFor } from "../lib/equipmentOccupancy";
import { EquipmentFormDrawer } from "./EquipmentFormDrawer";
import { EquipmentCardList, EquipmentRow, type EquipmentItemHandlers } from "./EquipmentItems";
import { EquipmentOccupancySummary } from "./EquipmentOccupancySummary";

const COLUMNS = ["Nome", "Modelo", "Nº série", "Sala", "Sessões", "Ocupação hoje", "Ativo", "Ações"];

interface EquipmentPanelProps {
  onCreate?: () => void;
  onAccessDenied?: (error: unknown) => void;
}

export function EquipmentPanel({ onCreate, onAccessDenied }: Readonly<EquipmentPanelProps>) {
  const { search, setSearch, debouncedSearch, page, setPage, clearSearch } =
    useSearchFilter();
  const [drawerEquipment, setDrawerEquipment] = useState<Equipment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Equipment | null>(null);

  const { data, error, isLoading, isError, isFetching, refetch } = useEquipment(
    debouncedSearch,
    page,
  );
  const deactivate = useDeactivateEquipment();
  const activate = useActivateEquipment();
  const deleteEquipment = useDeleteEquipment();
  const occupancy = useEquipmentOccupancy();
  useReportAccessDenied(error, onAccessDenied);
  useReportAccessDenied(occupancy.error, onAccessDenied);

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

  const equipmentList = isError ? [] : (data?.data ?? []);
  const hasEquipment = equipmentList.length > 0;
  const itemHandlers: EquipmentItemHandlers = {
    togglingId,
    occupancyOf: occupancyStateFor(occupancy),
    onToggleActive: toggleActive,
    onEdit: setDrawerEquipment,
    onDelete: setDeleteTarget,
  };

  return (
    <div className="space-y-6">
      <Input
        placeholder="Buscar por nome..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />

      {(hasEquipment || occupancy.data) && (
        <EquipmentOccupancySummary data={occupancy.data} isError={occupancy.isError} />
      )}

      {hasEquipment && <EquipmentCardList equipment={equipmentList} {...itemHandlers} />}

      <div className={cn(hasEquipment && "hidden md:block")}>
        <LuxTable label="Equipamentos da clínica">
          <thead className="hidden md:table-header-group">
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

            {isError && !isAccessDenied(error) && (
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
                      variant="no-results"
                      title="Nenhum equipamento encontrado"
                      message={`Nenhum equipamento corresponde a “${debouncedSearch}”.`}
                      onClearSearch={clearSearch}
                    />
                  ) : (
                    <LuxEmptyState
                      variant="first-use"
                      icon={<Wrench />}
                      title={
                        onCreate
                          ? "Cadastre um equipamento e saiba o que cada sala tem na hora de agendar"
                          : "A clínica ainda não tem equipamentos cadastrados"
                      }
                      message="Com o equipamento cadastrado, você acompanha a ocupação dele no dia."
                      action={onCreate && <Button onClick={onCreate}>Novo equipamento</Button>}
                    />
                  )}
                </LuxTd>
              </LuxTr>
            )}

            {equipmentList.map((equipment) => (
              <EquipmentRow key={equipment.id} equipment={equipment} {...itemHandlers} />
            ))}
          </tbody>
        </LuxTable>
      </div>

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
