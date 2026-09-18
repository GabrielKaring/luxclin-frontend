"use client";

import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { useClient } from "@/shared/hooks/useClient";
import { useHydrated } from "@/shared/hooks/useHydrated";
import {
  Button,
  LuxPageHeader,
  LuxPatientIdentityCard,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui";
import { RecordFormDrawer } from "./RecordFormDrawer";
import { PatientMetrics } from "./PatientMetrics";
import { PatientTimeline } from "./PatientTimeline";
import { PrivacyRequestsSection } from "./PrivacyRequestsSection";
import {
  useClinicProductVocabulary,
  usePatientRecordForAppointment,
  usePatientTimeline,
} from "../hooks/useMedicalRecords";
import { usePrivacyRequests } from "../hooks/usePrivacyRequests";
import { mergeProductSuggestions, productSuggestions } from "../lib/productSuggestions";

interface MedicalRecordsViewProps {
  patientId: string;
  appointmentId: string;
  canManageLgpd?: boolean;
}

export function MedicalRecordsView({
  patientId,
  appointmentId,
  canManageLgpd,
}: Readonly<MedicalRecordsViewProps>) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const hydrated = useHydrated();

  // Prontuário já criado para o atendimento atual (rascunho ou finalizado),
  // para o drawer refletir o estado real mesmo após reload/reabertura.
  const { data: existingRecord } = usePatientRecordForAppointment(patientId, appointmentId);

  const { data: timeline } = usePatientTimeline(patientId);

  const { data: patient } = useClient(patientId);

  const { data: privacyRequests } = usePrivacyRequests(canManageLgpd ? patientId : "");

  const { data: clinicProducts } = useClinicProductVocabulary(drawerOpen && Boolean(appointmentId));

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

  const recordAction = appointmentId ? (
    <Button variant="secondary" size="sm" disabled={!hydrated} onClick={() => setDrawerOpen(true)}>
      <FileText className="size-4" /> Prontuário
    </Button>
  ) : undefined;

  return (
    <div>
      {patient ? (
        <LuxPatientIdentityCard
          client={patient.data}
          actions={recordAction}
          metrics={<PatientMetrics patientId={patientId} />}
        />
      ) : (
        <LuxPageHeader
          title="Prontuário do paciente"
          subtitle="Evolução clínica, fotos e histórico de atendimentos"
          actions={recordAction}
        />
      )}

      <Tabs defaultValue="history" variant="underline" className="mt-6">
        <TabsList aria-label="Seções do prontuário">
          <TabsTrigger value="history">
            Histórico
            {timeline && <span className="lux-num ml-1.5">{timeline.total}</span>}
          </TabsTrigger>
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
          <PatientTimeline patientId={patientId} />
        </TabsContent>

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
