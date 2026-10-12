"use client";

import { useState } from "react";
import type { BillingSubscription, PlanModule } from "@/shared/types/billing";
import { Button } from "@/shared/ui";
import { isManageable } from "../lib/subscription";
import { CancelSubscriptionDialog } from "./CancelSubscriptionDialog";
import { ChangePlanDialog } from "./ChangePlanDialog";

type OpenDialog = "change" | "cancel" | null;

interface SubscriptionActionsProps {
  subscription: BillingSubscription;
  onScheduled: (lostModules: PlanModule[]) => void;
}

export function SubscriptionActions({
  subscription,
  onScheduled,
}: Readonly<SubscriptionActionsProps>) {
  const [openDialog, setOpenDialog] = useState<OpenDialog>(null);

  if (!isManageable(subscription)) return null;

  function toggle(dialog: Exclude<OpenDialog, null>) {
    return (open: boolean) => setOpenDialog(open ? dialog : null);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" onClick={() => setOpenDialog("cancel")}>
        Cancelar assinatura
      </Button>
      <Button type="button" onClick={() => setOpenDialog("change")}>
        Trocar de plano
      </Button>

      <ChangePlanDialog
        open={openDialog === "change"}
        onOpenChange={toggle("change")}
        current={{ plan: subscription.plan, interval: subscription.interval }}
        onScheduled={onScheduled}
      />
      <CancelSubscriptionDialog
        open={openDialog === "cancel"}
        onOpenChange={toggle("cancel")}
        periodEnd={subscription.currentPeriodEnd}
      />
    </div>
  );
}
