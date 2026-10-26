"use client";

import { LuxLinesSkeleton, LuxLoadFailed, LuxRetryButton } from "@/shared/ui";
import { useClientAlerts } from "../../hooks/useClientAlerts";
import { AlertRow } from "../ClientAlertsPanel";
import { SessionSection } from "./SessionSection";

function AlertsContent({ patientId }: Readonly<{ patientId: string }>) {
  const { data, isError, isFetching, refetch } = useClientAlerts(patientId);

  if (data && data.length === 0) {
    return <p className="text-body-sm text-neutral-600">Sem alertas registrados</p>;
  }

  if (data) {
    return (
      <ul className="space-y-2">
        {data.map((alert) => (
          <AlertRow key={alert.id} alert={alert} />
        ))}
      </ul>
    );
  }

  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar os alertas"
        action={<LuxRetryButton size="lg" isFetching={isFetching} onRetry={() => void refetch()} />}
      />
    );
  }

  return <LuxLinesSkeleton label="Carregando os alertas" />;
}

export function SessionAlerts({ patientId }: Readonly<{ patientId: string }>) {
  return (
    <SessionSection title="Alertas e contraindicações">
      <AlertsContent patientId={patientId} />
    </SessionSection>
  );
}
