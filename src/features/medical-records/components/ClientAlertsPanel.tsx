"use client";

import { AlertTriangle, Info } from "lucide-react";
import { Card } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import type { ClientAlert } from "@/shared/types/client-alert";
import { useClientAlerts } from "../hooks/useClientAlerts";

const TONES = {
  allergy: "bg-warning-bg text-warning-fg",
  caution: "bg-info-bg text-info-fg",
} as const;

function AlertRow({ alert }: Readonly<{ alert: ClientAlert }>) {
  const Icon = alert.type === "allergy" ? AlertTriangle : Info;

  return (
    <li className={cn("flex items-start gap-2 rounded-md px-3 py-2", TONES[alert.type])}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span className="text-body-sm">
        <strong>{alert.label}:</strong> {alert.description}
      </span>
    </li>
  );
}

export function ClientAlertsPanel({ patientId }: Readonly<{ patientId: string }>) {
  const { data, isPending, isError } = useClientAlerts(patientId);

  if (isPending || isError || !data || data.length === 0) return null;

  return (
    <Card className="p-5">
      <h3 className="text-h3">Alertas e contraindicações</h3>
      <ul className="mt-3 space-y-2">
        {data.map((alert) => (
          <AlertRow key={alert.id} alert={alert} />
        ))}
      </ul>
    </Card>
  );
}
