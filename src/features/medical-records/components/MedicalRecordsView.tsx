"use client";

import { useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { useClient } from "@/shared/hooks/useClient";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, LuxPageHeader, LuxPatientIdentityCard } from "@/shared/ui";
import { RecordFormDrawer } from "./RecordFormDrawer";
import { PatientTimeline } from "./PatientTimeline";
import { PrivacyRequestsSection } from "./PrivacyRequestsSection";
import {
  useClinicProductVocabulary,
  usePatientRecordForAppointment,
  usePatientTimeline,
} from "../hooks/useMedicalRecords";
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

  const { data: patient, isError: patientFailed } = useClient(patientId);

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
      {patientFailed ? (
        <LuxPageHeader
          title="Prontuário do paciente"
          subtitle="Evolução clínica, fotos e histórico de atendimentos"
          actions={recordAction}
        />
      ) : (
        <LuxPatientIdentityCard client={patient?.data} actions={recordAction} />
      )}

      <div className="mt-6 space-y-6">
        <PatientTimeline patientId={patientId} />

        {canManageLgpd && <PrivacyRequestsSection patientId={patientId} />}
      </div>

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
