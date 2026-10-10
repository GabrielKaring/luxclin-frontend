import Link from "next/link";
import { INTERVAL_LABELS, PLAN_LABELS } from "@/shared/lib/billing/labels";
import type { ClinicAccess, ClinicPlan } from "@/shared/types/billing";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui";
import { MISSING_VALUE } from "../lib/format";
import { SUBSCRIPTION_HREF } from "../lib/routes";
import { SubscriptionStatusBadge } from "./SubscriptionStatusBadge";

interface SubscriptionSummaryProps {
  access: ClinicAccess | null;
  plan: ClinicPlan | null;
}

export function SubscriptionSummary({ access, plan }: Readonly<SubscriptionSummaryProps>) {
  const planName = plan?.code ? PLAN_LABELS[plan.code] : MISSING_VALUE;
  const status = access?.status ?? null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Assinatura</CardTitle>
        <CardDescription>Plano e situação da assinatura da clínica.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-h3">Plano</dt>
            <dd className="text-body-sm mt-1 text-neutral-800">
              {plan?.interval ? `${planName} · ${INTERVAL_LABELS[plan.interval]}` : planName}
            </dd>
          </div>
          <div>
            <dt className="text-h3">Situação</dt>
            <dd className="text-body-sm mt-1 text-neutral-800">
              {status ? <SubscriptionStatusBadge status={status} /> : MISSING_VALUE}
            </dd>
          </div>
        </dl>

        <Button asChild variant="outline">
          <Link href={SUBSCRIPTION_HREF}>Gerenciar assinatura</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
