"use client";

import Link from "next/link";
import { CheckCircle2, Clock, Loader2, MailCheck } from "lucide-react";
import { Button, FormAlert, LuxEmptyState } from "@/shared/ui";
import { useCheckoutReturn } from "../hooks/useCheckoutReturn";
import { DASHBOARD_HREF, verifyFailureMessage } from "../lib/checkoutReturn";

export function CheckoutReturnView() {
  const { phase, verify } = useCheckoutReturn();

  return (
    <div aria-live="polite" className="space-y-4">
      {phase === "polling" && (
        <LuxEmptyState
          icon={<Loader2 className="size-6 motion-safe:animate-spin" />}
          title="Confirmando seu pagamento…"
          message="Isso pode levar alguns segundos. Não feche esta página."
        />
      )}

      {phase === "confirmed" && (
        <LuxEmptyState
          icon={<CheckCircle2 className="size-6" />}
          title="Pagamento confirmado"
          message="Abrindo o painel…"
        />
      )}

      {phase === "timed-out" && (
        <>
          <LuxEmptyState
            icon={<Clock className="size-6" />}
            title="O pagamento ainda não foi confirmado"
            message="Se você já concluiu o pagamento, peça uma nova verificação."
            action={
              <Button type="button" disabled={verify.isPending} onClick={() => verify.mutate()}>
                {verify.isPending ? "Verificando…" : "Verificar pagamento"}
              </Button>
            }
          />
          {verify.isError && <FormAlert>{verifyFailureMessage(verify.error)}</FormAlert>}
        </>
      )}

      {phase === "unconfirmed" && (
        <LuxEmptyState
          icon={<MailCheck className="size-6" />}
          title="Pagamento aguardando confirmação"
          message="Ainda não recebemos a confirmação. Avisaremos por e-mail."
          action={
            <Button asChild variant="outline">
              <Link href={DASHBOARD_HREF}>Ir para o painel</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
