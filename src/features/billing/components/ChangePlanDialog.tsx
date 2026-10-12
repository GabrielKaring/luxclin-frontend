"use client";

import { useState } from "react";
import { INTERVAL_LABELS } from "@/shared/lib/billing/labels";
import type { PlanCode, PlanInterval, PlanModule } from "@/shared/types/billing";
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
  lostModules,
  planOptions,
  type CurrentPlan,
} from "../lib/changePlan";
import { ChangePlanPayment } from "./ChangePlanPayment";
import { LostModulesNotice } from "./LostModulesNotice";
import { PlanChoiceList } from "./PlanChoiceList";

const INTERVAL_OPTIONS: readonly { value: PlanInterval; label: string }[] = [
  { value: "monthly", label: INTERVAL_LABELS.monthly },
  { value: "annual", label: INTERVAL_LABELS.annual },
];

interface ChangePlanBodyProps {
  current: CurrentPlan;
  onScheduled: (lostModules: PlanModule[]) => void;
  onDismiss: () => void;
}

function ChangePlanBody({ current, onScheduled, onDismiss }: Readonly<ChangePlanBodyProps>) {
  const plans = usePlans();
  const change = useChangePlan();
  const [interval, selectInterval] = useState<PlanInterval>(current.interval ?? "monthly");
  const [selected, select] = useState<PlanCode | null>(null);

  if (change.data?.kind === "checkout" && change.variables) {
    return (
      <ChangePlanPayment
        target={change.variables}
        checkoutUrl={change.data.checkoutUrl}
        amountCents={change.data.amountCents}
        onDismiss={onDismiss}
      />
    );
  }

  const blocked = blocksIntervalChange(current, interval);
  const available = plans.data ?? [];
  const options = planOptions(available, current, interval);
  const target = options.find((plan) => plan.code === selected) ?? null;

  function chooseInterval(next: PlanInterval) {
    selectInterval(next);
    select(null);
  }

  function confirm() {
    if (!target) return;

    change.mutate(
      { plan: target.code, interval },
      {
        onSuccess: (result) => {
          if (result.kind === "scheduled") onScheduled(result.lostModules);
        },
      },
    );
  }

  return (
    <div className="space-y-4">
      <LuxSegmentedControl
        label="Ciclo de cobrança"
        value={interval}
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

      {!blocked && plans.data && (
        <PlanChoiceList
          plans={options}
          interval={interval}
          selected={target?.code ?? null}
          onSelect={select}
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
  onScheduled,
}: Readonly<ChangePlanDialogProps>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Trocar de plano</DialogTitle>
          <DialogDescription>Escolha o novo plano e o ciclo de cobrança.</DialogDescription>
        </DialogHeader>
        <ChangePlanBody
          current={current}
          onScheduled={(modules) => {
            onScheduled(modules);
            onOpenChange(false);
          }}
          onDismiss={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
