"use client";

import { useEffect, useState } from "react";
import { Trash2, Wrench } from "lucide-react";
import { formatDateTimeIn } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import {
  Button,
  LuxBadge,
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
import { maintenancePhase, PHASE_BADGE } from "../lib/maintenance";

const COLUMNS = ["Recurso", "Início", "Fim", "Observação", "Situação", "Ações"];

export function MaintenancePanel({ onCreate }: Readonly<{ onCreate: () => void }>) {
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<MaintenanceWindow | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useMaintenanceWindows(page);
  const cancel = useCancelMaintenance();
  const timeZone = useClinicTimezone();
  const lastPage = data?.meta.last_page;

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

  return (
    <div className="space-y-6">
      <LuxTable label="Manutenções da clínica">
        <thead>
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

          {isError && (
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
                  action={<Button onClick={onCreate}>Agendar manutenção</Button>}
                />
              </LuxTd>
            </LuxTr>
          )}

          {!isError &&
            data?.data.map((item) => {
              const phase = PHASE_BADGE[maintenancePhase(item)];
              const name = item.resource.name ?? "Recurso removido";

              return (
                <LuxTr key={item.id} className="hover:bg-neutral-50">
                  <LuxTd className="font-medium">
                    {name}
                    <span className="ml-2 text-body-sm font-normal text-neutral-600">
                      {item.resource.type === "room" ? "Sala" : "Equipamento"}
                    </span>
                  </LuxTd>
                  <LuxTd className="lux-num text-neutral-600">{formatDateTimeIn(item.starts_at, timeZone)}</LuxTd>
                  <LuxTd className="lux-num text-neutral-600">{formatDateTimeIn(item.ends_at, timeZone)}</LuxTd>
                  <LuxTd className="text-neutral-600">{item.notes ?? "—"}</LuxTd>
                  <LuxTd>
                    <LuxBadge variant={phase.variant} dot>
                      {phase.label}
                    </LuxBadge>
                  </LuxTd>
                  <LuxTd className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Cancelar manutenção de ${name}`}
                      className="text-danger-fg hover:text-danger-fg"
                      disabled={cancel.isPending}
                      onClick={() => setCancelTarget(item)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </LuxTd>
                </LuxTr>
              );
            })}
        </tbody>
      </LuxTable>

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
