"use client";

import { useState } from "react";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import {
  Button,
  CARD_FRAME,
  LuxBadge,
  LuxEmptyState,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRetryButton,
} from "@/shared/ui";
import type {
  PrivacyRequestStatus,
  PrivacyRequestType,
} from "@/shared/types/privacyRequest";
import {
  useCreatePrivacyRequest,
  useMyPrivacyRequests,
} from "../hooks/useMyPrivacyRequests";
import { ConfirmDeleteMyDataDialog } from "./ConfirmDeleteMyDataDialog";

const TYPE_LABELS: Record<PrivacyRequestType, string> = {
  export: "Exportação dos seus dados",
  deletion: "Exclusão dos seus dados",
};

const STATUS_META: Record<
  PrivacyRequestStatus,
  { label: string; variant: "warning" | "success" }
> = {
  pending: { label: "Pendente", variant: "warning" },
  completed: { label: "Concluída", variant: "success" },
};

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function MyPrivacyView() {
  const { data, isLoading, isError, isFetching, refetch } = useMyPrivacyRequests();
  const createRequest = useCreatePrivacyRequest();
  const hydrated = useHydrated();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const exporting = createRequest.isPending && createRequest.variables === "export";

  const requests = data?.data ?? [];
  const hasPendingExport = requests.some(
    (request) => request.type === "export" && request.status === "pending"
  );
  const hasPendingDeletion = requests.some(
    (request) => request.type === "deletion" && request.status === "pending"
  );

  return (
    <div>
      <LuxPageHeader
        title="Privacidade / Seus dados"
        subtitle="Exerça seus direitos de titular sobre os dados que a clínica mantém sobre você."
      />

      <div className="space-y-6">
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => createRequest.mutate("export")}
            disabled={!hydrated || isLoading || hasPendingExport || createRequest.isPending}
          >
            <Download className="size-4" />
            {exporting ? "Solicitando..." : "Solicitar exportação"}
          </Button>
          <Button
            variant="destructive"
            onClick={() => setConfirmDelete(true)}
            disabled={!hydrated || isLoading || hasPendingDeletion || createRequest.isPending}
          >
            <Trash2 className="size-4" />
            Solicitar exclusão
          </Button>
        </div>

        {(hasPendingExport || hasPendingDeletion) && (
          <p className="text-caption">
            Você já tem uma solicitação pendente deste tipo — aguarde a conclusão antes de solicitar
            novamente.
          </p>
        )}

        <section className={CARD_FRAME}>
          <header className="border-b border-neutral-200 px-5 py-4">
            <h2 className="text-h3">Suas solicitações</h2>
          </header>

          {isLoading && (
            <LuxLinesSkeleton label="Carregando suas solicitações" className="px-5 py-6" />
          )}

          {isError && (
            <LuxLoadFailed
              title="Não foi possível carregar suas solicitações"
              action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
            />
          )}

          {!isLoading && !isError && requests.length === 0 && (
            <LuxEmptyState
              icon={<ShieldCheck className="size-6" />}
              title="Nenhuma solicitação"
              message="Você ainda não solicitou exportação ou exclusão dos seus dados."
            />
          )}

          {!isLoading && !isError && requests.length > 0 && (
            <ul className="divide-y divide-neutral-200">
              {requests.map((request) => {
                const status = STATUS_META[request.status];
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
                        Solicitado em {formatDate(request.created_at)}
                        {request.executed_at && ` · Concluída em ${formatDate(request.executed_at)}`}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {confirmDelete && (
          <ConfirmDeleteMyDataDialog
            isPending={createRequest.isPending}
            onConfirm={() => createRequest.mutateAsync("deletion").then(() => undefined)}
            onClose={() => setConfirmDelete(false)}
          />
        )}
      </div>
    </div>
  );
}
