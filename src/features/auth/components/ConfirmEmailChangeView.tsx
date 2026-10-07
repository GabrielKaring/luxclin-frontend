"use client";

import { useState } from "react";
import Link from "next/link";
import { unstable_rethrow, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Clock, LinkIcon } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { formatWait } from "@/shared/lib/throttle";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui";
import { useConfirmEmailChange } from "../hooks/useConfirmEmailChange";
import { useRetryAfterCountdown } from "../hooks/useRetryAfterCountdown";
import { EmailChangeError, throttleSecondsOf } from "../lib/emailChange";
import { signOutAction } from "../actions";

const INVALID_LINK_MESSAGE =
  "Este link de confirmação é inválido. Peça a troca de e-mail de novo em Configurações.";

const SIGN_OUT_FAILED_MESSAGE =
  "Seu e-mail foi alterado, mas não conseguimos encerrar a sessão neste dispositivo. Vá para o login para entrar com o endereço novo.";

interface DeadLink {
  title: string;
  message: string;
}

function deadLinkFrom(error: Error): DeadLink | null {
  if (!(error instanceof EmailChangeError)) return null;

  switch (error.code) {
    case "EMAIL_CHANGE_LINK_EXPIRED":
      return { title: "Link expirado", message: error.message };
    case "EMAIL_CHANGE_LINK_USED":
      return { title: "Link já utilizado", message: error.message };
    case "EMAIL_ADDRESS_TAKEN":
      return { title: "E-mail indisponível", message: error.message };
    case "VALIDATION_ERROR":
      return error.fields.token ? { title: "Link inválido", message: INVALID_LINK_MESSAGE } : null;
    default:
      return null;
  }
}

function confirmLabel(signOutFailed: boolean, busy: boolean): string {
  if (signOutFailed) return "E-mail alterado";
  if (busy) return "Confirmando…";

  return "Confirmar troca";
}

function LoginLinkButton({ variant }: Readonly<{ variant?: "ghost" }>) {
  return (
    <Button asChild variant={variant} className="w-full">
      <Link href="/login">Ir para o login</Link>
    </Button>
  );
}

export function ConfirmEmailChangeView() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const queryClient = useQueryClient();
  const confirmEmailChange = useConfirmEmailChange();
  const hydrated = useHydrated();

  const [deadLink, setDeadLink] = useState<DeadLink | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const [throttled, setThrottled] = useState(false);
  const { waitSeconds, isWaiting, start: startWait } = useRetryAfterCountdown();

  function handleConfirm() {
    setGeneralError(null);
    setThrottled(false);

    confirmEmailChange.mutate(token, {
      onSuccess: async () => {
        setCompleted(true);
        await queryClient.cancelQueries();
        queryClient.clear();

        try {
          await signOutAction();
        } catch (error) {
          try {
            unstable_rethrow(error);
          } catch (navigation) {
            toast.success("E-mail alterado. Sua sessão foi encerrada; entre com o endereço novo.");
            throw navigation;
          }

          setSignOutFailed(true);
          setGeneralError(SIGN_OUT_FAILED_MESSAGE);
        }
      },
      onError: (error) => {
        const seconds = throttleSecondsOf(error);

        if (seconds !== undefined) {
          setThrottled(true);
          startWait(seconds);
          return;
        }

        const dead = deadLinkFrom(error);

        if (dead) {
          setDeadLink(dead);
          return;
        }

        setGeneralError(error.message);
      },
    });
  }

  if (!token || deadLink) {
    return (
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LinkIcon className="size-5 text-danger-fg" />
            {deadLink?.title ?? "Link inválido"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p role={deadLink ? "alert" : undefined} className="text-body-sm text-neutral-800">
            {deadLink?.message ?? INVALID_LINK_MESSAGE}
          </p>
          <LoginLinkButton />
        </CardContent>
      </Card>
    );
  }

  const busy = confirmEmailChange.isPending || completed;

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Confirmar troca de e-mail</CardTitle>
        <CardDescription>
          Ao confirmar, este endereço passa a ser o seu e-mail de acesso à Luxclin. Todas as
          sessões abertas são encerradas e você entra de novo com o endereço novo.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {throttled && (
          <div
            role="alert"
            className="text-body-sm flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-warning-fg"
          >
            <Clock className="mt-0.5 size-4 shrink-0" />
            <div className="space-y-1">
              <p>Muitas tentativas seguidas. Aguarde para tentar de novo.</p>
              {isWaiting && (
                <p aria-live="off">Você poderá tentar novamente em {formatWait(waitSeconds)}.</p>
              )}
              <p aria-live="polite">{isWaiting ? "" : "Você já pode tentar novamente."}</p>
            </div>
          </div>
        )}

        {generalError && (
          <p
            role="alert"
            className="text-body-sm flex items-start gap-2 rounded-md border border-danger-border bg-danger-bg p-3 text-danger-fg"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            {generalError}
          </p>
        )}

        <Button
          type="button"
          className="w-full"
          disabled={!hydrated || busy || isWaiting}
          onClick={handleConfirm}
        >
          {confirmLabel(signOutFailed, busy)}
        </Button>

        {(signOutFailed || ((generalError || throttled) && !completed)) && (
          <LoginLinkButton variant="ghost" />
        )}
      </CardContent>
    </Card>
  );
}
