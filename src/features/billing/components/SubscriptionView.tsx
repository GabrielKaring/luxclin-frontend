"use client";

import Link from "next/link";
import { CreditCard } from "lucide-react";
import { failureMessage, isUserRetryable } from "@/shared/lib/http-error";
import type { ClinicAccess } from "@/shared/types/billing";
import {
  Button,
  LuxEmptyState,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRefreshFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { useSubscription } from "../hooks/useSubscription";
import { PLANS_HREF } from "../lib/routes";
import { canReactivate, isCancellationScheduled, isPaymentPending } from "../lib/subscription";
import { PaymentsTable } from "./PaymentsTable";
import { SubscriptionActions } from "./SubscriptionActions";
import { SubscriptionDetails } from "./SubscriptionDetails";

const SUBSCRIPTION_TITLE = "Minha assinatura";

const SUBSCRIPTION_SUBTITLE = "Plano, situação e pagamentos da assinatura da clínica.";

interface SubscriptionContentProps {
  access: ClinicAccess | null;
}

function SubscriptionContent({ access }: Readonly<SubscriptionContentProps>) {
  const { data, isPending, isError, isFetching, error, refetch } = useSubscription();

  if (isPending) return <LuxLinesSkeleton label="Carregando assinatura" />;

  const retry = isUserRetryable(error) ? (
    <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
  ) : undefined;

  if (isError && data === undefined) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar a assinatura"
        message={failureMessage(error)}
        action={retry}
      />
    );
  }

  const refreshFailed = (
    <LuxRefreshFailed
      failed={isError}
      message="Não foi possível atualizar a assinatura. Você está vendo os últimos dados carregados."
      detail={failureMessage(error)}
      action={retry}
    />
  );

  if (!data) {
    return (
      <div className="space-y-6">
        {refreshFailed}
        <LuxEmptyState
          icon={<CreditCard className="size-6" />}
          title="Sua clínica ainda não tem assinatura"
          message="Escolha um plano para continuar usando a Luxclin."
          action={
            <Button asChild>
              <Link href={PLANS_HREF}>Ver planos</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {refreshFailed}

      {isPaymentPending(data) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-body-sm text-neutral-600">
            O último pagamento não foi aprovado. Assine de novo com outro cartão para regularizar. A
            assinatura anterior é cancelada quando o novo pagamento for confirmado.
          </p>
          <Button asChild>
            <Link href={PLANS_HREF}>Regularizar</Link>
          </Button>
        </div>
      )}

      {canReactivate(data) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-body-sm text-neutral-600">
            {isCancellationScheduled(data)
              ? "Assine de novo para continuar depois do fim do período pago. Os dias pagos que faltam viram crédito na assinatura nova e, em outro plano, são convertidos pelo preço dele."
              : "Assine de novo para voltar a usar todos os recursos do seu plano."}
          </p>
          <Button asChild>
            <Link href={PLANS_HREF}>Reativar</Link>
          </Button>
        </div>
      )}

      <SubscriptionDetails subscription={data} access={access} />

      <PaymentsTable payments={data.payments} />
    </div>
  );
}

interface SubscriptionViewProps {
  access: ClinicAccess | null;
}

export function SubscriptionView({ access }: Readonly<SubscriptionViewProps>) {
  const { data } = useSubscription();

  return (
    <div className="space-y-6">
      <LuxPageHeader
        title={SUBSCRIPTION_TITLE}
        subtitle={SUBSCRIPTION_SUBTITLE}
        actions={data ? <SubscriptionActions subscription={data} /> : undefined}
      />
      <SubscriptionContent access={access} />
    </div>
  );
}
