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
  ClinicPrivacyRequest,
  PrivacyRequestStatus,
} from "@/shared/types/privacyRequest";
import {
  useExecuteAnonymize,
  useExecuteExport,
  usePrivacyRequests,
} from "../hooks/usePrivacyRequests";
import { PRIVACY_REQUEST_CHANNEL_LABELS, PRIVACY_REQUEST_TYPE_LABELS } from "../schemas";
import { ConfirmAnonymizeDialog } from "./ConfirmAnonymizeDialog";
import { RegisterPrivacyRequestDialog } from "./RegisterPrivacyRequestDialog";
import { safeTimeZone } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

interface Props {
  patientId: string;
}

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

function originLabel(request: ClinicPrivacyRequest, timeZone?: string): string {
  const createdAt = formatDate(request.created_at, timeZone);
  if (request.origin !== "clinic") return `Solicitado pelo titular em ${createdAt}`;

  const author = request.registered_by_name ? ` por ${request.registered_by_name}` : "";
  const channel = request.channel ? ` (${PRIVACY_REQUEST_CHANNEL_LABELS[request.channel]})` : "";

  return `Registrada${author}${channel} em ${createdAt}`;
}

export function PrivacyRequestsSection({ patientId }: Readonly<Props>) {
  const timeZone = useClinicTimezone();
  const { data, isLoading, isError, isFetching, refetch } = usePrivacyRequests(patientId);
  const exportRequest = useExecuteExport(patientId);
  const anonymize = useExecuteAnonymize(patientId);
  const [anonymizeTarget, setAnonymizeTarget] = useState<ClinicPrivacyRequest | null>(null);
  const [registering, setRegistering] = useState(false);

  const requests = data?.data ?? [];
  const pendingTypes = [
    ...new Set(requests.filter((request) => request.status === "pending").map((r) => r.type)),
  ];
  const canRegister =
    Boolean(data) && pendingTypes.length < Object.keys(PRIVACY_REQUEST_TYPE_LABELS).length;

  return (
    <section className={CARD_FRAME}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-neutral-200 px-5 py-4">
        <div className="flex min-w-0 flex-1 basis-64 items-center gap-2">
          <ShieldCheck className="size-5 shrink-0 text-primary-600" />
          <div className="min-w-0">
            <h2 className="text-h3">Solicitações LGPD</h2>
            <p className="text-caption">
              Exportação (portabilidade) e exclusão (anonimização), solicitadas pelo titular ou
              registradas pela clínica.
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setRegistering(true)}
          disabled={!canRegister}
        >
          Registrar solicitação do paciente
        </Button>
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
          message="Nenhuma solicitação foi registrada para este paciente."
        />
      )}

      {!isLoading && !isError && requests.length > 0 && (
        <ul className="divide-y divide-neutral-200">
          {requests.map((request) => {
            const status = STATUS_META[request.status];
            const isPending = request.status === "pending";
            const isExporting = exportRequest.isPending && exportRequest.variables === request.id;

            return (
              <li
                key={request.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-col gap-1 sm:flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-sm font-medium">
                      {PRIVACY_REQUEST_TYPE_LABELS[request.type]}
                    </span>
                    <LuxBadge variant={status.variant} dot>
                      {status.label}
                    </LuxBadge>
                  </div>
                  <span className="text-caption">
                    {originLabel(request, timeZone)}
                    {request.executed_at &&
                      ` · Executada em ${formatDate(request.executed_at, timeZone)}${
                        request.executed_by_name ? ` por ${request.executed_by_name}` : ""
                      }`}
                  </span>
                  {request.notes && (
                    <p className="whitespace-pre-line break-words text-body-sm text-neutral-700">
                      {request.notes}
                    </p>
                  )}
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

      {registering && (
        <RegisterPrivacyRequestDialog
          patientId={patientId}
          pendingTypes={pendingTypes}
          onClose={() => setRegistering(false)}
        />
      )}
    </section>
  );
}
