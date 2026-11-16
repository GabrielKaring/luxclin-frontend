"use client";

import { useState } from "react";
import { UserRoundCheck } from "lucide-react";
import {
  Button,
  CARD_FRAME,
  LuxConfirmDialog,
  LuxIconTile,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { calendarDate } from "@/shared/lib/datetime";
import { isAccessDenied } from "@/shared/lib/http-error";
import { cn, formatDate } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";
import type { PortalLinkRequest } from "@/shared/types/portalLinkRequest";
import {
  useApprovePortalLinkRequest,
  usePortalLinkRequests,
  useRejectPortalLinkRequest,
} from "../hooks/usePortalLinkRequests";

const TITLE_ID = "portal-link-requests-title";

function pendingCountLabel(total: number): string {
  return total === 1
    ? "1 pedido de acesso ao portal aguardando aprovação"
    : `${total} pedidos de acesso ao portal aguardando aprovação`;
}

function partialPageLabel(shown: number, total: number): string | null {
  return shown < total
    ? `Mostrando ${shown} de ${total}. Os demais aparecem conforme estes forem decididos.`
    : null;
}

interface RequestItemProps {
  request: PortalLinkRequest;
  busy: boolean;
  approving: boolean;
  onApprove: () => void;
  onReject: () => void;
}

function PortalLinkRequestItem({
  request,
  busy,
  approving,
  onApprove,
  onReject,
}: Readonly<RequestItemProps>) {
  const timeZone = useClinicTimezone();

  return (
    <li className="flex flex-col gap-3 border-t border-neutral-100 py-4 first:border-t-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-0.5">
        <p className="truncate font-medium" title={request.name}>
          {request.name}
        </p>
        <p className="text-caption truncate" title={request.email}>
          {request.email}
        </p>
        <p className="text-caption lux-num">{request.phone ?? "Telefone não informado"}</p>
        <p className="text-caption">
          Ficha: {request.client.name} · CPF <span className="lux-num">{request.client.cpf}</span>
        </p>
        <p className="text-caption">
          Pedido em {formatDate(calendarDate(request.created_at, timeZone))}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button size="sm" variant="outline" disabled={busy} onClick={onReject}>
          Recusar
        </Button>
        <Button size="sm" disabled={busy} onClick={onApprove}>
          {approving ? "Aprovando..." : "Aprovar"}
        </Button>
      </div>
    </li>
  );
}

export function PortalLinkRequestsSection() {
  const canEdit = useCan("patients.edit");
  const { data, error, isError, isFetching, refetch } = usePortalLinkRequests(canEdit);
  const approve = useApprovePortalLinkRequest();
  const reject = useRejectPortalLinkRequest();
  const [rejecting, setRejecting] = useState<PortalLinkRequest | null>(null);

  const requests = data?.data ?? [];
  const failed = isError && !isAccessDenied(error);

  if (!canEdit || (!failed && requests.length === 0)) return null;

  const total = data?.meta.total ?? requests.length;
  const partial = partialPageLabel(requests.length, total);

  const busy = approve.isPending || reject.isPending;

  function confirmReject() {
    if (!rejecting) return;
    reject.mutate(rejecting.id, { onSettled: () => setRejecting(null) });
  }

  return (
    <section aria-labelledby={TITLE_ID} className={cn(CARD_FRAME, "p-5")}>
      <div className="flex items-start gap-3">
        <LuxIconTile icon={<UserRoundCheck />} />
        <div className="min-w-0">
          <h2 id={TITLE_ID} className="text-h3">
            Pedidos de acesso ao portal
          </h2>
          {!failed && <p className="text-body-sm text-neutral-600">{pendingCountLabel(total)}</p>}
          {!failed && partial && <p className="text-caption">{partial}</p>}
        </div>
      </div>

      {failed && (
        <LuxLoadFailed
          title="Não foi possível carregar os pedidos de acesso ao portal"
          action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
        />
      )}

      {!failed && (
        <ul className="mt-2">
          {requests.map((request) => (
            <PortalLinkRequestItem
              key={request.id}
              request={request}
              busy={busy}
              approving={approve.isPending && approve.variables === request.id}
              onApprove={() => approve.mutate(request.id)}
              onReject={() => setRejecting(request)}
            />
          ))}
        </ul>
      )}

      {rejecting && (
        <LuxConfirmDialog
          open
          onOpenChange={(open) => !open && setRejecting(null)}
          title="Recusar pedido"
          description={
            <>
              <strong>{rejecting.name}</strong> não recebe acesso ao portal por este pedido. A ficha
              de {rejecting.client.name} continua como está.
            </>
          }
          confirmLabel="Recusar"
          pendingLabel="Recusando..."
          destructive
          pending={reject.isPending}
          onConfirm={confirmReject}
        />
      )}
    </section>
  );
}
