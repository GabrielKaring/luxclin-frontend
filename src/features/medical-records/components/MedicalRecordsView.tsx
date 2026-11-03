"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, FileText, UserX } from "lucide-react";
import { useClient } from "@/shared/hooks/useClient";
import { useClientSummary } from "@/shared/hooks/useClientSummary";
import { useCanViewPrices } from "@/shared/hooks/useCanViewPrices";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { useCan } from "@/shared/providers/permissions-provider";
import { ClientNotFoundError } from "@/shared/lib/clients/errors";
import { failureMessage, isAccessDenied, isUserRetryable } from "@/shared/lib/http-error";
import {
  Button,
  LuxEmptyState,
  LuxPageHeader,
  LuxPatientIdentityCard,
  LuxRefreshFailed,
  LuxRetryButton,
  Tabs,
  TabsContent,
} from "@/shared/ui";
import { PatientFinancialTab } from "./PatientFinancialTab";
import { PatientPhotosTab } from "./PatientPhotosTab";
import { ClientAlertsPanel } from "./ClientAlertsPanel";
import { ClinicalNotesTab } from "./ClinicalNotesTab";
import { PatientDocumentsTab } from "./PatientDocumentsTab";
import { PatientTimeline } from "./PatientTimeline";
import { PrivacyRequestsSection } from "./PrivacyRequestsSection";
import { RecordSectionNav, type RecordSection } from "./RecordSectionNav";
import { RecordsAccessDenied } from "./RecordsAccessDenied";
import { usePatientTimeline } from "../hooks/useMedicalRecords";
import { useMedicalRecordExport } from "../hooks/useMedicalRecordExport";
import { usePrivacyRequests } from "../hooks/usePrivacyRequests";

interface MedicalRecordsViewProps {
  patientId: string;
  appointmentId: string;
}

export function MedicalRecordsView({ patientId, appointmentId }: Readonly<MedicalRecordsViewProps>) {
  const hydrated = useHydrated();
  const canManageLgpd = useCan("privacy.manage");
  const canViewPrices = useCanViewPrices();

  const { data: timeline } = usePatientTimeline(patientId);

  const {
    data: patient,
    error: patientError,
    isLoading: patientLoading,
    isError: patientFailed,
    isFetching: patientFetching,
    refetch: refetchPatient,
  } = useClient(patientId);

  const summary = useClientSummary(patientId);

  const { data: privacyRequests } = usePrivacyRequests(canManageLgpd ? patientId : "");

  const exportRecord = useMedicalRecordExport();

  const [section, setSection] = useState("history");

  if (patientError instanceof ClientNotFoundError) {
    return (
      <div>
        <LuxPageHeader title="Prontuário do paciente" />
        <LuxEmptyState
          icon={<UserX className="size-6" />}
          title="Paciente não encontrado"
          message="Ele pode não existir nesta clínica ou não estar entre os pacientes que você já atendeu."
        />
      </div>
    );
  }

  if (isAccessDenied(patientError)) {
    return (
      <div>
        <LuxPageHeader title="Prontuário do paciente" />
        <RecordsAccessDenied error={patientError} />
      </div>
    );
  }

  const recordAction = appointmentId ? (
    <Button asChild variant="secondary" size="sm">
      <Link href={`/appointments/${encodeURIComponent(appointmentId)}/session`}>
        <FileText className="size-4" /> Prontuário
      </Link>
    </Button>
  ) : undefined;

  const sections: RecordSection[] = [
    { value: "history", label: "Histórico", count: timeline?.total },
    { value: "notes", label: "Anotações clínicas" },
    { value: "photos", label: "Antes & depois" },
    { value: "documents", label: "Documentos" },
    ...(canViewPrices ? [{ value: "financial", label: "Financeiro" }] : []),
    ...(canManageLgpd ? [{ value: "lgpd", label: "LGPD", count: privacyRequests?.data.length }] : []),
  ];

  const headerActions = (
    <>
      <Button
        variant="secondary"
        size="sm"
        disabled={!hydrated || exportRecord.isPending}
        onClick={() => exportRecord.mutate(patientId)}
      >
        <Download className="size-4" />
        {exportRecord.isPending ? "Gerando…" : "Exportar PDF"}
      </Button>
      {recordAction}
    </>
  );

  return (
    <div>
      {patient ? (
        <LuxPatientIdentityCard client={patient.data} summary={summary} actions={headerActions} />
      ) : (
        <>
          <LuxPageHeader
            title="Prontuário do paciente"
            subtitle={
              patientLoading
                ? "Carregando os dados do paciente..."
                : "Evolução clínica, fotos e histórico de atendimentos"
            }
            actions={headerActions}
          />
          <LuxRefreshFailed
            failed={patientFailed}
            message="Não foi possível carregar os dados do paciente. O prontuário abaixo continua disponível."
            detail={failureMessage(patientError)}
            action={
              isUserRetryable(patientError) ? (
                <LuxRetryButton isFetching={patientFetching} onRetry={refetchPatient} />
              ) : undefined
            }
          />
        </>
      )}

      <Tabs value={section} onValueChange={setSection} variant="underline" className="mt-6">
        <RecordSectionNav sections={sections} active={section} onSelect={setSection} />

        <TabsContent value="history" className="pt-5">
          <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr] xl:items-start">
            <PatientTimeline patientId={patientId} />
            <ClientAlertsPanel patientId={patientId} />
          </div>
        </TabsContent>

        <TabsContent value="notes" className="pt-5">
          <ClinicalNotesTab patientId={patientId} />
        </TabsContent>

        <TabsContent value="photos" className="pt-5">
          <PatientPhotosTab patientId={patientId} />
        </TabsContent>

        <TabsContent value="documents" className="pt-5">
          <PatientDocumentsTab patientId={patientId} />
        </TabsContent>

        {canViewPrices && (
          <TabsContent value="financial" className="pt-5">
            <PatientFinancialTab patientId={patientId} />
          </TabsContent>
        )}

        {canManageLgpd && (
          <TabsContent value="lgpd" className="pt-5">
            <PrivacyRequestsSection patientId={patientId} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
