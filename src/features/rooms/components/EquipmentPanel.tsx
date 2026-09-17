"use client";

import { useState } from "react";
import { SearchX, Wrench } from "lucide-react";
import {
  Button,
  Input,
  LuxBadge,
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
import type { Equipment } from "@/shared/types/equipment";
import { useEquipment } from "../hooks/useEquipment";
import { EquipmentFormDrawer } from "./EquipmentFormDrawer";
import { ConfirmDeactivateEquipmentDialog } from "./ConfirmDeactivateEquipmentDialog";

const COLUMNS = ["Nome", "Modelo", "Nº série", "Sala", "Status", "Ações"];

export function EquipmentPanel({ onCreate }: Readonly<{ onCreate: () => void }>) {
  const { search, setSearch, debouncedSearch, page, setPage, clearSearch } =
    useSearchFilter();
  const [drawerEquipment, setDrawerEquipment] = useState<Equipment | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<Equipment | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useEquipment(debouncedSearch, page);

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
                <LuxTd>
                  <StatusBadge isActive={equipment.is_active} />
                </LuxTd>
                <LuxTd className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setDrawerEquipment(equipment)}>
                      Editar
                    </Button>
                    {equipment.is_active && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setDeactivateTarget(equipment)}
                      >
                        Inativar
                      </Button>
                    )}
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
      {deactivateTarget && (
        <ConfirmDeactivateEquipmentDialog
          equipment={deactivateTarget}
          onClose={() => setDeactivateTarget(null)}
        />
      )}
    </div>
  );
}

function StatusBadge({ isActive }: Readonly<{ isActive: boolean }>) {
  return (
    <LuxBadge variant={isActive ? "success" : "danger"}>{isActive ? "Ativo" : "Inativo"}</LuxBadge>
  );
}
