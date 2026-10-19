"use client";

import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { formatWait } from "@/shared/lib/throttle";
import { Button } from "@/shared/ui";
import { useResendEmailChange } from "../hooks/useResendEmailChange";
import { throttleSecondsOf } from "../lib/emailChange";

interface PendingEmailNoticeProps {
  pendingEmail: string;
  waitSeconds: number;
  onAttempt: () => void;
  onThrottled: (seconds: number) => void;
}

function resendLabel(isPending: boolean, waitSeconds: number): string {
  if (isPending) return "Reenviando…";
  if (waitSeconds > 0) return `Reenviar em ${formatWait(waitSeconds)}`;

  return "Reenviar link";
}

export function PendingEmailNotice({
  pendingEmail,
  waitSeconds,
  onAttempt,
  onThrottled,
}: Readonly<PendingEmailNoticeProps>) {
  const hydrated = useHydrated();
  const resend = useResendEmailChange();

  function handleResend() {
    onAttempt();
    resend.mutate(undefined, {
      onSuccess: (sentTo) => {
        toast.success(`Reenviamos o link de confirmação para ${sentTo ?? pendingEmail}.`);
      },
      onError: (error) => {
        const seconds = throttleSecondsOf(error);

        if (seconds !== undefined) {
          onThrottled(seconds);
          return;
        }

        toast.error(error.message);
      },
    });
  }

  return (
    <div className="text-body-sm flex flex-wrap items-start gap-3 rounded-md border border-info-border bg-info-bg p-3 text-info-fg">
      <MailCheck className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium break-all">Aguardando confirmação em {pendingEmail}</p>
        <p>
          O e-mail atual continua valendo até você clicar no link que enviamos para o endereço
          novo.
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!hydrated || resend.isPending || waitSeconds > 0}
        onClick={handleResend}
      >
        {resendLabel(resend.isPending, waitSeconds)}
      </Button>
    </div>
  );
}
