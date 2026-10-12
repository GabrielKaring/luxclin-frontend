"use client";

import Link from "next/link";
import { CreditCard } from "lucide-react";
import { useState } from "react";
import { failureMessage, isUserRetryable } from "@/shared/lib/http-error";
import type { ClinicAccess, PlanModule } from "@/shared/types/billing";
import {
  Button,
  LuxEmptyState,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRetryButton,
} from "@/shared/ui";
import { useSubscription } from "../hooks/useSubscription";
import { PLANS_HREF } from "../lib/routes";
import { canReactivate } from "../lib/subscription";
import { PaymentsTable } from "./PaymentsTable";
import { SubscriptionActions } from "./SubscriptionActions";
import { SubscriptionDetails } from "./SubscriptionDetails";

const SUBSCRIPTION_TITLE = "Minha assinatura";

const SUBSCRIPTION_SUBTITLE = "Plano, situação e pagamentos da assinatura da clínica.";

interface SubscriptionContentProps {
  access: ClinicAccess | null;
  lostModules: readonly PlanModule[];
}

function SubscriptionContent({ access, lostModules }: Readonly<SubscriptionContentProps>) {
  const { data, isPending, isError, isFetching, error, refetch } = useSubscription();

  if (isPending) return <LuxLinesSkeleton label="Carregando assinatura" />;

  if (isError && data === undefined) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar a assinatura"
        message={failureMessage(error)}
        action={
          isUserRetryable(error) ? (
            <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
          ) : undefined
        }
      />
    );
  }

  if (!data) {
    return (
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
    );
  }

  return (
    <div className="space-y-6">
      {canReactivate(data) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-body-sm text-neutral-600">
            Assine de novo para voltar a usar todos os recursos do seu plano.
          </p>
          <Button asChild>
            <Link href={PLANS_HREF}>Reativar</Link>
          </Button>
        </div>
      )}

      <SubscriptionDetails subscription={data} access={access} lostModules={lostModules} />

      <PaymentsTable payments={data.payments} />
    </div>
  );
}

interface SubscriptionViewProps {
  access: ClinicAccess | null;
}

export function SubscriptionView({ access }: Readonly<SubscriptionViewProps>) {
  const { data } = useSubscription();
  const [lostModules, setLostModules] = useState<readonly PlanModule[]>([]);

  return (
    <div className="space-y-6">
      <LuxPageHeader
        title={SUBSCRIPTION_TITLE}
        subtitle={SUBSCRIPTION_SUBTITLE}
        actions={
          data ? <SubscriptionActions subscription={data} onScheduled={setLostModules} /> : undefined
        }
      />
      <SubscriptionContent access={access} lostModules={lostModules} />
    </div>
  );
}
