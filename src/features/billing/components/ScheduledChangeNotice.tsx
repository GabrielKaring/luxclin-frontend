"use client";

import { CalendarClock } from "lucide-react";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { PlanCode, ScheduledChange } from "@/shared/types/billing";
import { Button } from "@/shared/ui";
import { usePlans } from "../hooks/usePlans";
import { useUndoScheduledChange } from "../hooks/useUndoScheduledChange";
import { lostModules } from "../lib/changePlan";
import { billingDate, planWithInterval } from "../lib/format";
import { LostModulesNotice } from "./LostModulesNotice";

interface ScheduledChangeNoticeProps {
  change: ScheduledChange;
  currentPlan: PlanCode | null;
}

export function ScheduledChangeNotice({ change, currentPlan }: Readonly<ScheduledChangeNoticeProps>) {
  const timeZone = useClinicTimezone();
  const plans = usePlans();
  const undo = useUndoScheduledChange();
  const effectiveAt = billingDate(change.effectiveAt, timeZone);
  const target = planWithInterval(change.plan, change.interval);
  const lost = plans.data ? lostModules(currentPlan, change.plan, plans.data) : [];

  return (
    <div className="space-y-3">
      <div className="text-body-sm flex flex-wrap items-center gap-3 rounded-md border border-info-border bg-info-bg p-4 text-info-fg">
        <CalendarClock aria-hidden className="size-4 shrink-0" />
        <p role="status" className="flex-1">
          <span className="font-semibold">Troca agendada:</span>{" "}
          {effectiveAt
            ? `a partir de ${effectiveAt}, o plano passa a ser ${target}.`
            : `o plano passa a ser ${target} na próxima renovação.`}
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={undo.isPending}
          onClick={() => undo.mutate()}
        >
          {undo.isPending ? "Desfazendo…" : "Desfazer mudança agendada"}
        </Button>
      </div>

      <LostModulesNotice modules={lost} deadline={effectiveAt} />
    </div>
  );
}
