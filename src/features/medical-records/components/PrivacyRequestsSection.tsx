"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  Button,
  CARD_FRAME,
  LuxBadge,
  LuxEmptyState,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import type {
  PrivacyRequest,
  PrivacyRequestStatus,
  PrivacyRequestType,
} from "@/shared/types/privacyRequest";
import {
  useExecuteAnonymize,
  useExecuteExport,
  usePrivacyRequests,
} from "../hooks/usePrivacyRequests";
import { ConfirmAnonymizeDialog } from "./ConfirmAnonymizeDialog";
import { safeTimeZone } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

interface Props {
  patientId: string;
}

const TYPE_LABELS: Record<PrivacyRequestType, string> = {
  export: "Exportação",
  deletion: "Exclusão",
};

const STATUS_META: Record<PrivacyRequestStatus, { label: string; variant: "warning" | "success" }> = {
  pending: { label: "Pendente", variant: "warning" },
  completed: { label: "Concluída", variant: "success" },
};

function formatDate(value: string, timeZone?: string): string {
  return new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: safeTimeZone(timeZone),
  });
}

export function PrivacyRequestsSection({ patientId }: Readonly<Props>) {
  const timeZone = useClinicTimezone();
  const { data, isLoading, isError, isFetching, refetch } = usePrivacyRequests(patientId);
  const exportRequest = useExecuteExport(patientId);
  const anonymize = useExecuteAnonymize(patientId);
  const [anonymizeTarget, setAnonymizeTarget] = useState<PrivacyRequest | null>(null);

  const requests = data?.data ?? [];

  return (
    <section className={CARD_FRAME}>
      <header className="flex items-center gap-2 border-b border-neutral-200 px-5 py-4">
        <ShieldCheck className="size-5 text-primary-600" />
        <div>
          <h2 className="text-h3">Solicitações LGPD</h2>
          <p className="text-caption">
            Exportação (portabilidade) e exclusão (anonimização) solicitadas pelo titular.
          </p>
        </div>
      </header>

      {isLoading && (
        <LuxLinesSkeleton label="Carregando as solicitações de privacidade" className="px-5 py-6" />
      )}

      {isError && (
        <LuxLoadFailed
          title="Não foi possível carregar as solicitações de privacidade"
          action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
        />
      )}

      {!isLoading && !isError && requests.length === 0 && (
        <LuxEmptyState
          icon={<ShieldCheck className="size-6" />}
          title="Nenhuma solicitação LGPD"
          message="O titular ainda não registrou solicitações de exportação ou exclusão dos prontuários."
        />
      )}

      {!isLoading && !isError && requests.length > 0 && (
        <ul className="divide-y divide-neutral-200">
          {requests.map((request) => {
            const status = STATUS_META[request.status];
            const isPending = request.status === "pending";
            const isExporting = exportRequest.isPending && exportRequest.variables === request.id;

            return (
              <li key={request.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{TYPE_LABELS[request.type]}</span>
                    <LuxBadge variant={status.variant} dot>
                      {status.label}
                    </LuxBadge>
                  </div>
                  <span className="text-caption">
                    Solicitado pelo titular em {formatDate(request.created_at, timeZone)}
                    {request.executed_at &&
                      ` · Executada em ${formatDate(request.executed_at, timeZone)}${
                        request.executed_by_name ? ` por ${request.executed_by_name}` : ""
                      }`}
                  </span>
                </div>

                {isPending && request.type === "export" && (
                  <Button
                    size="sm"
                    onClick={() => exportRequest.mutate(request.id)}
                    disabled={isExporting}
                  >
                    {isExporting ? "Exportando..." : "Executar exportação"}
                  </Button>
                )}

                {isPending && request.type === "deletion" && (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => setAnonymizeTarget(request)}
                    disabled={anonymize.isPending}
                  >
                    Executar anonimização
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {anonymizeTarget && (
        <ConfirmAnonymizeDialog
          isPending={anonymize.isPending}
          onConfirm={() => anonymize.mutateAsync(anonymizeTarget.id).then(() => undefined)}
          onClose={() => setAnonymizeTarget(null)}
        />
      )}
    </section>
  );
}
