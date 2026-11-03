"use client";

import { useState } from "react";
import { useIsMutating } from "@tanstack/react-query";
import type { PlanCode, PlanInterval } from "@/shared/types/billing";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FormAlert,
  LuxLinesSkeleton,
  LuxRetryButton,
  LuxSegmentedControl,
} from "@/shared/ui";
import { useChangePlan } from "../hooks/useChangePlan";
import { usePlans } from "../hooks/usePlans";
import { billingActionMessage } from "../lib/apiError";
import {
  ANNUAL_TO_MONTHLY_MESSAGE,
  blocksIntervalChange,
  CHANGE_PLAN_MESSAGES,
  hidesSmallerPlans,
  lostModules,
  planOptions,
  SMALLER_PLAN_INTERVAL_MESSAGE,
  type CurrentPlan,
} from "../lib/changePlan";
import { INTERVAL_OPTIONS } from "../lib/plans";
import { ChangePlanPayment } from "./ChangePlanPayment";
import { LostModulesNotice } from "./LostModulesNotice";
import { PlanChoiceList } from "./PlanChoiceList";

interface ChangePlanBodyProps {
  current: CurrentPlan;
  onDismiss: () => void;
}

function ChangePlanBody({ current, onDismiss }: Readonly<ChangePlanBodyProps>) {
  const plans = usePlans();
  const change = useChangePlan();
  const [billingInterval, setBillingInterval] = useState<PlanInterval>(
    current.interval ?? "monthly",
  );
  const [selectedPlan, setSelectedPlan] = useState<PlanCode | null>(null);

  if (change.data?.kind === "checkout" && change.variables) {
    return (
      <ChangePlanPayment
        target={change.variables}
        current={current}
        checkoutUrl={change.data.checkoutUrl}
        amountCents={change.data.amountCents}
        onDismiss={onDismiss}
      />
    );
  }

  const blocked = blocksIntervalChange(current, billingInterval);
  const available = plans.data ?? [];
  const options = planOptions(available, current, billingInterval);
  const target = options.find((plan) => plan.code === selectedPlan) ?? null;
  const onlySmallerPlans =
    options.length === 0 && hidesSmallerPlans(available, current, billingInterval);

  function chooseInterval(next: PlanInterval) {
    setBillingInterval(next);
    setSelectedPlan(null);
  }

  function confirm() {
    if (!target) return;

    change.mutate(
      { plan: target.code, interval: billingInterval },
      {
        onSuccess: (result) => {
          if (result.kind !== "checkout") onDismiss();
        },
      },
    );
  }

  return (
    <div className="space-y-4">
      <LuxSegmentedControl
        label="Ciclo de cobrança"
        value={billingInterval}
        options={INTERVAL_OPTIONS}
        onValueChange={chooseInterval}
      />

      {blocked && <p className="text-body-sm text-neutral-600">{ANNUAL_TO_MONTHLY_MESSAGE}</p>}

      {!blocked && plans.isPending && <LuxLinesSkeleton label="Carregando planos" />}

      {!blocked && plans.isError && !plans.data && (
        <div className="space-y-2">
          <FormAlert>Não foi possível carregar os planos.</FormAlert>
          <LuxRetryButton size="sm" isFetching={plans.isFetching} onRetry={plans.refetch} />
        </div>
      )}

      {!blocked && plans.data && onlySmallerPlans && (
        <p className="text-body-sm text-neutral-600">{SMALLER_PLAN_INTERVAL_MESSAGE}</p>
      )}

      {!blocked && plans.data && !onlySmallerPlans && (
        <PlanChoiceList
          plans={options}
          interval={billingInterval}
          selected={target?.code ?? null}
          onSelect={setSelectedPlan}
        />
      )}

      {target && (
        <LostModulesNotice modules={lostModules(current.plan, target.code, available)} />
      )}

      {change.isError && (
        <FormAlert>{billingActionMessage(change.error, CHANGE_PLAN_MESSAGES.fallback)}</FormAlert>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDismiss} disabled={change.isPending}>
          Voltar
        </Button>
        {!blocked && (
          <Button type="button" onClick={confirm} disabled={!target || change.isPending}>
            {change.isPending ? "Trocando…" : "Confirmar troca"}
          </Button>
        )}
      </div>
    </div>
  );
}

interface ChangePlanDialogProps extends Omit<ChangePlanBodyProps, "onDismiss"> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChangePlanDialog({
  open,
  onOpenChange,
  current,
}: Readonly<ChangePlanDialogProps>) {
  const pending = useIsMutating({ mutationKey: ["billing-subscription", "change"] }) > 0;

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Trocar de plano</DialogTitle>
          <DialogDescription>Escolha o novo plano e o ciclo de cobrança.</DialogDescription>
        </DialogHeader>
        <ChangePlanBody current={current} onDismiss={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
