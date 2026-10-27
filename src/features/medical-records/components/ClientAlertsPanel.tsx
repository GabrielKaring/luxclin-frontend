"use client";

import { useState } from "react";
import { AlertTriangle, Info, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  LuxConfirmDialog,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { cn } from "@/shared/lib/utils";
import { useCan } from "@/shared/providers/permissions-provider";
import type { ClientAlert } from "@/shared/types/client-alert";
import { useClientAlerts, useDeleteClientAlert } from "../hooks/useClientAlerts";
import { ClientAlertForm } from "./ClientAlertForm";

const TONES = {
  allergy: "bg-warning-bg text-warning-fg",
  caution: "bg-info-bg text-info-fg",
} as const;

interface AlertRowProps {
  alert: ClientAlert;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function AlertRow({ alert, onEdit, onDelete }: Readonly<AlertRowProps>) {
  const Icon = alert.type === "allergy" ? AlertTriangle : Info;

  return (
    <li className={cn("flex items-start gap-2 rounded-md py-2 pl-3 pr-1", TONES[alert.type])}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span className="flex-1 text-body-sm">
        <strong>{alert.label}:</strong> {alert.description}
      </span>
      {onEdit && (
        <Button variant="ghost" size="icon" className="size-7" aria-label={`Editar alerta: ${alert.description}`} onClick={onEdit}>
          <Pencil className="size-3.5" />
        </Button>
      )}
      {onDelete && (
        <Button variant="ghost" size="icon" className="size-7" aria-label={`Remover alerta: ${alert.description}`} onClick={onDelete}>
          <Trash2 className="size-3.5" />
        </Button>
      )}
    </li>
  );
}

export function ClientAlertsPanel({ patientId }: Readonly<{ patientId: string }>) {
  const hydrated = useHydrated();
  const editsPatient = useCan("patients.edit");
  const canCreateRecord = useCan("medical-records.create");
  const canUpdateRecord = useCan("medical-records.update");
  const canAdd = editsPatient || canCreateRecord;
  const canChange = editsPatient || canUpdateRecord;
  const { data, isPending, isError, isFetching, refetch } = useClientAlerts(patientId);
  const remove = useDeleteClientAlert(patientId);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientAlert | null>(null);

  async function confirmDelete() {
    if (!deleteTarget) return;

    const deleted = await remove.mutateAsync(deleteTarget.id).then(
      () => true,
      () => false,
    );
    if (deleted) setDeleteTarget(null);
  }

  function startAdding() {
    setEditingId(null);
    setAdding(true);
  }

  function startEditing(id: string) {
    setAdding(false);
    setEditingId(id);
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 xl:flex-nowrap">
        <h3 className="text-h3">Alertas e contraindicações</h3>
        {canAdd && !adding && data && (
          <Button variant="ghost" size="sm" disabled={!hydrated} onClick={startAdding}>
            <Plus className="size-4" /> Adicionar alerta
          </Button>
        )}
      </div>

      {isPending && <LuxLinesSkeleton label="Carregando os alertas" className="mt-3" />}

      {!isPending && isError && (
        <LuxLoadFailed
          title="Não foi possível carregar os alertas"
          action={<LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />}
        />
      )}

      {adding && (
        <div className="mt-3">
          <ClientAlertForm patientId={patientId} onDone={() => setAdding(false)} />
        </div>
      )}

      {data?.length === 0 && !adding && (
        <p className="mt-3 text-body-sm text-neutral-600">Nenhum alerta registrado para este paciente.</p>
      )}

      {data && data.length > 0 && (
        <ul className="mt-3 space-y-2">
          {data.map((alert) =>
            alert.id === editingId ? (
              <li key={alert.id}>
                <ClientAlertForm patientId={patientId} alert={alert} onDone={() => setEditingId(null)} />
              </li>
            ) : (
              <AlertRow
                key={alert.id}
                alert={alert}
                onEdit={canChange ? () => startEditing(alert.id) : undefined}
                onDelete={canChange ? () => setDeleteTarget(alert) : undefined}
              />
            ),
          )}
        </ul>
      )}

      <LuxConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Remover alerta"
        description={
          <>
            O alerta <strong>{deleteTarget?.description}</strong> sai do prontuário do paciente.
          </>
        }
        confirmLabel="Remover"
        pendingLabel="Removendo..."
        destructive
        pending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </Card>
  );
}
