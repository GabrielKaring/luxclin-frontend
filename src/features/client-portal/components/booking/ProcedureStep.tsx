"use client";

import { ChevronRight, Clock, PackageX } from "lucide-react";
import { CARD_FRAME, LuxEmptyState, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import type { PortalProcedure } from "@/shared/types/portalBooking";
import { cn } from "@/shared/lib/utils";
import { usePortalProcedures } from "../../hooks/usePortalBooking";
import { formatDuration, formatPrice } from "../../lib/format";
import { portalLoadMessage } from "../../lib/unavailable";

interface ProcedureStepProps {
  onSelect: (procedure: PortalProcedure) => void;
}

export function ProcedureStep({ onSelect }: Readonly<ProcedureStepProps>) {
  const { data, isLoading, isError, error, isFetching, refetch } = usePortalProcedures();

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className={cn(CARD_FRAME, "h-20 animate-pulse")} />
        <div className={cn(CARD_FRAME, "h-20 animate-pulse")} />
      </div>
    );
  }

  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar os procedimentos"
        message={portalLoadMessage(error)}
        action={
          <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
        }
      />
    );
  }

  const procedures = data ?? [];

  if (procedures.length === 0) {
    return (
      <LuxEmptyState
        icon={<PackageX className="size-6" />}
        title="Nenhum procedimento disponível para agendamento online"
        message="Fale com a clínica por telefone para marcar seu atendimento."
      />
    );
  }

  return (
    <ul className="space-y-3">
      {procedures.map((procedure) => (
        <li key={procedure.id}>
          <button
            type="button"
            onClick={() => onSelect(procedure)}
            className={cn(
              CARD_FRAME,
              "flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-blush hover:ring-1 hover:ring-primary-200"
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="text-h2 block truncate">{procedure.name}</span>
              {procedure.description && (
                <span className="text-body-sm mt-0.5 block truncate text-neutral-600">
                  {procedure.description}
                </span>
              )}
              <span className="text-body-sm mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-neutral-600">
                {formatDuration(procedure.duration_minutes) && (
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-4 text-neutral-400" />
                    {formatDuration(procedure.duration_minutes)}
                  </span>
                )}
                <span className="lux-num font-semibold text-neutral-800">
                  {formatPrice(procedure.price)}
                </span>
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-neutral-400" />
          </button>
        </li>
      ))}
    </ul>
  );
}
