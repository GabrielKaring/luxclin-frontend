"use client";

import { useState } from "react";
import { ExternalLink, FileText, Image as ImageIcon, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  LuxBadge,
  LuxConfirmDialog,
  LuxEmptyState,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { calendarDate } from "@/shared/lib/datetime";
import { formatDate } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";
import type { ClientDocument } from "@/shared/types/client-document";
import { useClientDocuments, useDeleteClientDocument } from "../hooks/useClientDocuments";
import { DocumentUploadForm } from "./DocumentUploadForm";

function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export function PatientDocumentsTab({ patientId }: Readonly<{ patientId: string }>) {
  const timeZone = useClinicTimezone();
  const canUpload = useCan("medical-records.create");
  const canRemove = useCan("medical-records.update");
  const { data, isPending, isError, isFetching, refetch } = useClientDocuments(patientId);
  const remove = useDeleteClientDocument(patientId);
  const [deleteTarget, setDeleteTarget] = useState<ClientDocument | null>(null);

  async function confirmDelete() {
    if (!deleteTarget) return;

    const deleted = await remove.mutateAsync(deleteTarget.id).then(
      () => true,
      () => false,
    );
    if (deleted) setDeleteTarget(null);
  }

  return (
    <div className="flex flex-col gap-5">
      {canUpload && (
        <Card className="p-5">
          <h3 className="mb-3 text-h3">Enviar documento</h3>
          <DocumentUploadForm patientId={patientId} />
        </Card>
      )}

      {isPending && <LuxListSkeleton label="Carregando os documentos" rows={3} />}

      {!isPending && isError && (
        <LuxLoadFailed
          title="Não foi possível carregar os documentos"
          action={<LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />}
        />
      )}

      {data?.length === 0 && (
        <LuxEmptyState
          icon={<FileText className="size-6" />}
          title="Nenhum documento"
          message="Termos de consentimento, exames e receitas do paciente ficam guardados aqui."
        />
      )}

      {data && data.length > 0 && (
        <Card className="p-0">
          <ul className="divide-y divide-neutral-200">
            {data.map((document) => {
              const Icon = document.mime_type === "application/pdf" ? FileText : ImageIcon;

              return (
                <li key={document.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <Icon className="size-5 shrink-0 text-neutral-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm font-medium text-neutral-900">{document.name}</p>
                    <p className="text-body-sm text-neutral-600">
                      <span className="lux-num">{formatDate(calendarDate(document.created_at, timeZone))}</span>
                      {` · ${fileSize(document.size)}`}
                      {document.uploaded_by && ` · ${document.uploaded_by.name}`}
                    </p>
                  </div>
                  <LuxBadge variant="neutral">{document.category_label}</LuxBadge>
                  <Button variant="ghost" size="icon" asChild>
                    <a
                      href={document.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Abrir ${document.name}`}
                    >
                      <ExternalLink className="size-4" />
                    </a>
                  </Button>
                  {canRemove && document.can_delete && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir ${document.name}`}
                      className="text-danger-fg hover:text-danger-fg"
                      onClick={() => setDeleteTarget(document)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <LuxConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir documento"
        description={
          <>
            O arquivo <strong>{deleteTarget?.name}</strong> é apagado do prontuário do paciente.
          </>
        }
        confirmLabel="Excluir"
        pendingLabel="Excluindo..."
        destructive
        pending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
