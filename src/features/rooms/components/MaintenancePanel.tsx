"use client";

import { useEffect, useState } from "react";
import { Wrench } from "lucide-react";
import { isAccessDenied } from "@/shared/lib/http-error";
import { cn } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import {
  Button,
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
import type { MaintenanceWindow } from "@/shared/types/maintenance";
import { useCancelMaintenance, useMaintenanceWindows } from "../hooks/useMaintenanceWindows";
import { useReportAccessDenied } from "../hooks/useReportAccessDenied";
import { MaintenanceCardList, MaintenanceRow } from "./MaintenanceItems";

const COLUMNS = ["Recurso", "Início", "Fim", "Observação", "Situação", "Ações"];

interface MaintenancePanelProps {
  onCreate?: () => void;
  onAccessDenied?: (error: unknown) => void;
}

export function MaintenancePanel({ onCreate, onAccessDenied }: Readonly<MaintenancePanelProps>) {
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<MaintenanceWindow | null>(null);

  const { data, error, isLoading, isError, isFetching, refetch } = useMaintenanceWindows(page);
  const cancel = useCancelMaintenance();
  const timeZone = useClinicTimezone();
  const lastPage = data?.meta.last_page;
  useReportAccessDenied(error, onAccessDenied);

  useEffect(() => {
    if (lastPage && page > lastPage) setPage(lastPage);
  }, [lastPage, page]);

  async function confirmCancel() {
    if (!cancelTarget) return;

    const succeeded = await cancel.mutateAsync(cancelTarget.id).then(
      () => true,
      () => false,
    );
    if (succeeded) setCancelTarget(null);
  }

  const items = isError ? [] : (data?.data ?? []);
  const hasItems = items.length > 0;
  const itemProps = { timeZone, cancelling: cancel.isPending, onCancel: setCancelTarget };

  return (
    <div className="space-y-6">
      {hasItems && <MaintenanceCardList items={items} {...itemProps} />}

      <div className={cn(hasItems && "hidden md:block")}>
        <LuxTable label="Manutenções da clínica">
          <thead className="hidden md:table-header-group">
            <tr>
              {COLUMNS.map((column, index) => (
                <LuxTh key={column} className={index === COLUMNS.length - 1 ? "text-right" : undefined}>
                  {column}
                </LuxTh>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading && <LuxTableSkeleton label="Carregando manutenções" columns={COLUMNS.length} />}

            {isError && !isAccessDenied(error) && (
              <LuxTr>
                <LuxTd colSpan={COLUMNS.length} className="p-0">
                  <LuxLoadFailed
                    title="Não foi possível carregar as manutenções"
                    action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
                  />
                </LuxTd>
              </LuxTr>
            )}

            {!isLoading && !isError && data?.data.length === 0 && (
              <LuxTr>
                <LuxTd colSpan={COLUMNS.length} className="p-0">
                  <LuxEmptyState
                    icon={<Wrench className="size-6" />}
                    title="Nenhuma manutenção agendada"
                    message="Agende a parada de uma sala ou de um equipamento para bloquear a agenda no período."
                    action={onCreate && <Button onClick={onCreate}>Agendar manutenção</Button>}
                  />
                </LuxTd>
              </LuxTr>
            )}

            {items.map((item) => (
              <MaintenanceRow key={item.id} item={item} {...itemProps} />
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
          itemLabel="manutenções"
          busy={isFetching}
          onPageChange={setPage}
        />
      )}

      <LuxConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title="Cancelar manutenção"
        description={
          <>
            A parada de <strong>{cancelTarget?.resource.name ?? "recurso removido"}</strong> é
            removida e o recurso volta a aceitar agendamentos no período.
          </>
        }
        confirmLabel="Cancelar manutenção"
        pendingLabel="Cancelando..."
        destructive
        pending={cancel.isPending}
        onConfirm={confirmCancel}
      />
    </div>
  );
}
