"use client";

import Link from "next/link";
import { CreditCard } from "lucide-react";
import { useState } from "react";
import { COMING_SOON_PLAN } from "@/shared/lib/billing/coming-soon";
import { INTERVAL_LABELS } from "@/shared/lib/billing/labels";
import { failureMessage, isUserRetryable } from "@/shared/lib/http-error";
import type { PlanCode, PlanInterval } from "@/shared/types/billing";
import {
  FormAlert,
  LuxCardGridSkeleton,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRetryButton,
  LuxSegmentedControl,
} from "@/shared/ui";
import { usePlans } from "../hooks/usePlans";
import { useStartCheckout } from "../hooks/useStartCheckout";
import { asCheckoutError } from "../lib/checkout";
import { ANNUAL_DISCOUNT_HINT, sellsComingSoonPlan } from "../lib/plans";
import { CLINIC_DATA_HREF, SUBSCRIPTION_HREF } from "../lib/routes";
import { ComingSoonPlanCard, PlanCard } from "./PlanCard";

const INTERVAL_OPTIONS: readonly { value: PlanInterval; label: string }[] = [
  { value: "monthly", label: INTERVAL_LABELS.monthly },
  { value: "annual", label: INTERVAL_LABELS.annual },
];

interface PlansViewProps {
  currentPlan: PlanCode | null;
  currentInterval: PlanInterval | null;
}

function isCurrent(
  code: PlanCode,
  interval: PlanInterval,
  { currentPlan, currentInterval }: PlansViewProps,
): boolean {
  return code === currentPlan && (currentInterval === null || currentInterval === interval);
}

function CheckoutFailure({ error }: Readonly<{ error: unknown }>) {
  const failure = asCheckoutError(error);

  return (
    <FormAlert>
      <span>
        {failure.message}
        {failure.missingClinicDocument && (
          <>
            {" "}
            <Link href={CLINIC_DATA_HREF} className="font-medium underline">
              Completar dados da clínica
            </Link>
          </>
        )}
        {failure.hasActiveSubscription && (
          <>
            {" "}
            <Link href={SUBSCRIPTION_HREF} className="font-medium underline">
              Ver minha assinatura
            </Link>
          </>
        )}
      </span>
    </FormAlert>
  );
}

export function PlansView(props: Readonly<PlansViewProps>) {
  const [billingInterval, setBillingInterval] = useState<PlanInterval>(
    props.currentInterval ?? "monthly",
  );
  const { data, isPending, isError, isFetching, error, refetch } = usePlans();
  const checkout = useStartCheckout();
  const opening = checkout.isPending;

  return (
    <div className="space-y-6">
      <LuxPageHeader
        title="Planos"
        subtitle="Escolha o plano da clínica e o ciclo de cobrança."
        actions={
          <div className="flex flex-col items-end gap-1">
            <LuxSegmentedControl
              label="Ciclo de cobrança"
              value={billingInterval}
              options={INTERVAL_OPTIONS}
              onValueChange={setBillingInterval}
            />
            {billingInterval === "annual" && (
              <span className="text-caption">{ANNUAL_DISCOUNT_HINT}</span>
            )}
          </div>
        }
      />

      {checkout.isError && <CheckoutFailure error={checkout.error} />}

      {isPending && <LuxCardGridSkeleton label="Carregando planos" rows={3} />}

      {isError && !data && (
        <LuxLoadFailed
          title="Não foi possível carregar os planos"
          message={failureMessage(error)}
          action={
            isUserRetryable(error) ? (
              <LuxRetryButton isFetching={isFetching} onRetry={refetch} />
            ) : undefined
          }
        />
      )}

      {data?.length === 0 && (
        <LuxEmptyState
          icon={<CreditCard className="size-6" />}
          title="Nenhum plano disponível agora"
          message="Nenhum plano está à venda neste momento. Tente de novo mais tarde."
        />
      )}

      {data && data.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((plan) => (
            <PlanCard
              key={plan.code}
              plan={plan}
              interval={billingInterval}
              current={isCurrent(plan.code, billingInterval, props)}
              opening={
                opening &&
                checkout.variables?.plan === plan.code &&
                checkout.variables.interval === billingInterval
              }
              disabled={opening}
              onSubscribe={() => checkout.mutate({ plan: plan.code, interval: billingInterval })}
            />
          ))}
          {!sellsComingSoonPlan(data) && (
            <ComingSoonPlanCard current={isCurrent(COMING_SOON_PLAN, billingInterval, props)} />
          )}
        </div>
      )}
    </div>
  );
}
