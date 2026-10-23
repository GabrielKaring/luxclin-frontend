"use client";

import { useMemo, useState } from "react";
import { Download, FileText, UserX } from "lucide-react";
import { useClient } from "@/shared/hooks/useClient";
import { useClientSummary } from "@/shared/hooks/useClientSummary";
import { useCanViewPrices } from "@/shared/hooks/useCanViewPrices";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { useCan } from "@/shared/providers/permissions-provider";
import { ClientNotFoundError } from "@/shared/lib/clients/errors";
import {
  Button,
  LuxEmptyState,
  LuxPageHeader,
  LuxPatientIdentityCard,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui";
import { RecordFormDrawer } from "./RecordFormDrawer";
import { PatientFinancialTab } from "./PatientFinancialTab";
import { PatientPhotosTab } from "./PatientPhotosTab";
import { ClientAlertsPanel } from "./ClientAlertsPanel";
import { ClinicalNotesTab } from "./ClinicalNotesTab";
import { PatientDocumentsTab } from "./PatientDocumentsTab";
import { PatientTimeline } from "./PatientTimeline";
import { PrivacyRequestsSection } from "./PrivacyRequestsSection";
import {
  useClinicProductVocabulary,
  usePatientRecordForAppointment,
  usePatientTimeline,
} from "../hooks/useMedicalRecords";
import { useMedicalRecordExport } from "../hooks/useMedicalRecordExport";
import { usePrivacyRequests } from "../hooks/usePrivacyRequests";
import { mergeProductSuggestions, productSuggestions } from "../lib/productSuggestions";

interface MedicalRecordsViewProps {
  patientId: string;
  appointmentId: string;
}

export function MedicalRecordsView({ patientId, appointmentId }: Readonly<MedicalRecordsViewProps>) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const hydrated = useHydrated();
  const canManageLgpd = useCan("privacy.manage");
  const canCreateRecord = useCan("medical-records.create");
  const canUpdateRecord = useCan("medical-records.update");
  const canViewPrices = useCanViewPrices();

  const { data: existingRecord } = usePatientRecordForAppointment(patientId, appointmentId);

  const { data: timeline } = usePatientTimeline(patientId);

  const { data: patient, error: patientError } = useClient(patientId);

  const summary = useClientSummary(patientId);

  const { data: privacyRequests } = usePrivacyRequests(canManageLgpd ? patientId : "");

  const { data: clinicProducts } = useClinicProductVocabulary(drawerOpen && Boolean(appointmentId));

  const exportRecord = useMedicalRecordExport();

  const suggestedProducts = useMemo(
    () =>
      mergeProductSuggestions(
        productSuggestions(
          (timeline?.entries ?? []).filter((entry) => entry.appointment_id !== appointmentId)
        ),
        clinicProducts ?? []
      ),
    [timeline, appointmentId, clinicProducts]
  );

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

  const opensRecord = canCreateRecord || (Boolean(existingRecord) && canUpdateRecord);

  const recordAction = appointmentId && opensRecord ? (
    <Button variant="secondary" size="sm" disabled={!hydrated} onClick={() => setDrawerOpen(true)}>
      <FileText className="size-4" /> Prontuário
    </Button>
  ) : undefined;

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
        <LuxPageHeader
          title="Prontuário do paciente"
          subtitle="Evolução clínica, fotos e histórico de atendimentos"
          actions={headerActions}
        />
      )}

      <Tabs defaultValue="history" variant="underline" className="mt-6">
        <TabsList aria-label="Seções do prontuário">
          <TabsTrigger value="history">
            Histórico
            {timeline && <span className="lux-num ml-1.5">{timeline.total}</span>}
          </TabsTrigger>
          <TabsTrigger value="notes">Anotações clínicas</TabsTrigger>
          <TabsTrigger value="photos">Antes &amp; depois</TabsTrigger>
          <TabsTrigger value="documents">Documentos</TabsTrigger>
          {canViewPrices && <TabsTrigger value="financial">Financeiro</TabsTrigger>}
          {canManageLgpd && (
            <TabsTrigger value="lgpd">
              LGPD
              {privacyRequests && (
                <span className="lux-num ml-1.5">{privacyRequests.data.length}</span>
              )}
            </TabsTrigger>
          )}
        </TabsList>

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

      {appointmentId && (
        <RecordFormDrawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          appointmentId={appointmentId}
          existingRecord={existingRecord ?? undefined}
          suggestedProducts={suggestedProducts}
        />
      )}
    </div>
  );
}
