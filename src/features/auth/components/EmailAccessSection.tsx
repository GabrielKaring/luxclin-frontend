"use client";

import { useCallback, useState } from "react";
import { useMe } from "@/shared/hooks/useMe";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRefreshFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { useRetryAfterCountdown } from "@/shared/hooks/useRetryAfterCountdown";
import { EmailChangeForm } from "./EmailChangeForm";
import { PendingEmailNotice } from "./PendingEmailNotice";

export function EmailAccessSection() {
  const { data: me, isPending, isError, isFetching, refetch } = useMe();
  const { waitSeconds, start: startCountdown } = useRetryAfterCountdown();
  const [throttled, setThrottled] = useState(false);
  const pendingEmail = me?.data.pending_email ?? null;

  const startThrottle = useCallback(
    (seconds: number) => {
      setThrottled(true);
      startCountdown(seconds);
    },
    [startCountdown]
  );

  const clearThrottle = useCallback(() => setThrottled(false), []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>E-mail de acesso</CardTitle>
        <CardDescription>O endereço que você usa para entrar e receber os avisos da conta</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {isPending && <LuxLinesSkeleton label="Carregando e-mail de acesso" />}

        {!isPending && isError && !me && (
          <LuxLoadFailed
            title="Não foi possível carregar o seu e-mail"
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {me && (
          <LuxRefreshFailed
            failed={isError}
            message="Não foi possível atualizar o seu e-mail. Você está vendo os últimos dados carregados."
            action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
          />
        )}

        {me && (
          <div>
            <p className="text-body-sm text-neutral-600">E-mail atual</p>
            <p className="text-body font-medium break-all text-neutral-900">{me.data.email}</p>
          </div>
        )}

        {pendingEmail && (
          <PendingEmailNotice
            pendingEmail={pendingEmail}
            waitSeconds={waitSeconds}
            onAttempt={clearThrottle}
            onThrottled={startThrottle}
          />
        )}

        <EmailChangeForm
          hasPending={me ? pendingEmail !== null : undefined}
          waitSeconds={waitSeconds}
          throttled={throttled}
          onAttempt={clearThrottle}
          onThrottled={startThrottle}
        />
      </CardContent>
    </Card>
  );
}
