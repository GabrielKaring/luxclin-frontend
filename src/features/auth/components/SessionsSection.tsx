"use client";

import { useState } from "react";
import { Monitor } from "lucide-react";
import { toast } from "sonner";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { formatDateTimeIn } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LuxBadge,
  LuxConfirmDialog,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { useRevokeSession, useSessions, type AuthSession } from "../hooks/useSessions";
import { signOutAction } from "../actions";

type PendingRevoke = { kind: "one"; session: AuthSession } | { kind: "all" };

function dialogCopy(pending: PendingRevoke | null) {
  if (pending?.kind === "all") {
    return {
      title: "Encerrar todas as sessões",
      description: "Todos os acessos desta conta serão encerrados, inclusive este. Você precisará entrar de novo.",
      confirmLabel: "Encerrar todas",
    };
  }

  if (pending?.session.current) {
    return {
      title: "Encerrar esta sessão",
      description: "Este é o acesso que você está usando agora. Você precisará entrar de novo.",
      confirmLabel: "Encerrar e sair",
    };
  }

  return {
    title: "Encerrar sessão",
    description: "O dispositivo que usa esta sessão perde o acesso imediatamente.",
    confirmLabel: "Encerrar sessão",
  };
}

export function SessionsSection() {
  const hydrated = useHydrated();
  const timeZone = useClinicTimezone();
  const { data: sessions, isPending, isError, isFetching, refetch } = useSessions();
  const revoke = useRevokeSession();
  const showError = useMutationErrorToast();
  const [pending, setPending] = useState<PendingRevoke | null>(null);

  const copy = dialogCopy(pending);

  async function handleConfirm() {
    if (!pending) return;

    const endsOwnAccess = pending.kind === "all" || pending.session.current;

    try {
      await revoke.mutateAsync({
        id: pending.kind === "all" ? null : pending.session.id,
        endsOwnAccess,
      });
    } catch (error) {
      if (error instanceof Error) showError(error);
      else toast.error("Não foi possível encerrar a sessão.");
      return;
    }

    setPending(null);

    if (endsOwnAccess) {
      await signOutAction();
      return;
    }

    toast.success("Sessão encerrada.");
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-4 lg:flex-nowrap">
        <div>
          <CardTitle>Sessões ativas</CardTitle>
          <CardDescription>Acessos abertos com a sua conta</CardDescription>
        </div>
        {sessions && sessions.length > 0 && (
          <Button
            variant="outline"
            disabled={!hydrated || revoke.isPending}
            onClick={() => setPending({ kind: "all" })}
          >
            Encerrar todas
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {isPending && <LuxLinesSkeleton label="Carregando sessões" />}

        {!isPending && isError && (
          <LuxLoadFailed
            title="Não foi possível carregar as sessões"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {sessions && (
          <ul className="divide-y divide-neutral-200">
            {sessions.map((session) => (
              <li key={session.id} className="flex flex-wrap items-center gap-3 py-3">
                <Monitor className="size-5 shrink-0 text-neutral-400" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-body-sm font-medium text-neutral-900">
                    {session.name || "Navegador"}
                    {session.current && (
                      <LuxBadge variant="success" dot>
                        Sessão atual
                      </LuxBadge>
                    )}
                  </p>
                  <p className="text-body-sm text-neutral-600">
                    {session.created_at && `Iniciada em ${formatDateTimeIn(session.created_at, timeZone)}`}
                    {session.expires_at && ` · expira em ${formatDateTimeIn(session.expires_at, timeZone)}`}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!hydrated || revoke.isPending}
                  onClick={() => setPending({ kind: "one", session })}
                >
                  Encerrar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <LuxConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={copy.title}
        description={<p>{copy.description}</p>}
        confirmLabel={copy.confirmLabel}
        pendingLabel="Encerrando..."
        destructive
        pending={revoke.isPending}
        onConfirm={handleConfirm}
      />
    </Card>
  );
}
