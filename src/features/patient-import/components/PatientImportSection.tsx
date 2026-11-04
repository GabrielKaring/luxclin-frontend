"use client";

import { useState } from "react";
import { allowsReads, allowsWrites } from "@/shared/lib/billing/access-writes";
import { isAccessDenied } from "@/shared/lib/http-error";
import type { ClinicAccess } from "@/shared/types/billing";
import {
  AccessDeniedNotice,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  LuxLinesSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { useClientImportTracking } from "../hooks/useClientImportTracking";
import { useLatestClientImport } from "../hooks/useLatestClientImport";
import { ImportStatusSummary } from "./ImportStatusSummary";
import { ImportUploadForm } from "./ImportUploadForm";
import { ReadOnlyClinicNotice } from "./ReadOnlyClinicNotice";

interface PatientImportSectionProps {
  access: ClinicAccess | null;
}

export function PatientImportSection({ access }: Readonly<PatientImportSectionProps>) {
  const writable = allowsWrites(access?.status);
  const readOnly = !writable && allowsReads(access?.status);
  const latest = useLatestClientImport();
  const [replacingId, setReplacingId] = useState<string | null>(null);

  const current = latest.data ?? null;
  useClientImportTracking(current, latest.dataUpdatedAt);
  const showsUpload = !current || current.id === replacingId;

  function renderContent() {
    if (latest.isPending) return <LuxLinesSkeleton label="Carregando a importação de pacientes" />;

    if (latest.isError && latest.data === undefined) {
      if (isAccessDenied(latest.error)) return <AccessDeniedNotice error={latest.error} />;

      return (
        <LuxLoadFailed
          title="Não foi possível carregar a importação de pacientes"
          action={<LuxRetryButton isFetching={latest.isFetching} onRetry={latest.refetch} />}
        />
      );
    }

    if (showsUpload) {
      return (
        <ImportUploadForm
          writable={writable}
          onCancel={current ? () => setReplacingId(null) : undefined}
          onSent={() => setReplacingId(null)}
        />
      );
    }

    return (
      <ImportStatusSummary
        clientImport={current}
        writable={writable}
        onSendAnother={() => setReplacingId(current.id)}
      />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Importar pacientes</CardTitle>
        <CardDescription>
          Cadastre de uma vez os pacientes de uma planilha CSV. Você confere a prévia antes de
          importar.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {readOnly && <ReadOnlyClinicNotice />}
        {renderContent()}
      </CardContent>
    </Card>
  );
}
