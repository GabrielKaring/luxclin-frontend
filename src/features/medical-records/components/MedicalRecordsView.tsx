"use client";

import { useMemo, useState } from "react";
import { LuxPageHeader } from "@/shared/ui";
import { MedicalRecordButton } from "./MedicalRecordButton";
import { RecordFormDrawer } from "./RecordFormDrawer";
import { PatientTimeline } from "./PatientTimeline";
import { CompareModal } from "./CompareModal";
import { PrivacyRequestsSection } from "./PrivacyRequestsSection";
import { usePatientTimeline } from "../hooks/useMedicalRecords";
import { productSuggestions } from "../lib/productSuggestions";

interface MedicalRecordsViewProps {
  patientId: string;
  appointmentId: string;
  appointmentStatus?: string;
  canManageLgpd?: boolean;
}

export function MedicalRecordsView({
  patientId,
  appointmentId,
  appointmentStatus,
  canManageLgpd,
}: MedicalRecordsViewProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);

  // Prontuário já criado para o atendimento atual (rascunho ou finalizado),
  // para o drawer refletir o estado real mesmo após reload/reabertura.
  const { data: timeline } = usePatientTimeline(patientId);
  const existingRecord = timeline?.find((entry) => entry.appointment_id === appointmentId);

  const suggestedProducts = useMemo(
    () => productSuggestions((timeline ?? []).filter((entry) => entry.appointment_id !== appointmentId)),
    [timeline, appointmentId]
  );

  return (
    <div className="flex flex-col gap-5 p-6">
      <LuxPageHeader
        title="Prontuário do paciente"
        subtitle="Evolução clínica, fotos e histórico de atendimentos"
        actions={
          appointmentId ? (
            <MedicalRecordButton appointmentStatus={appointmentStatus} onOpen={() => setDrawerOpen(true)} />
          ) : undefined
        }
      />

      <PatientTimeline patientId={patientId} onCompare={() => setCompareOpen(true)} />

      {canManageLgpd && <PrivacyRequestsSection patientId={patientId} />}

      {appointmentId && (
        <RecordFormDrawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          appointmentId={appointmentId}
          existingRecord={existingRecord}
          suggestedProducts={suggestedProducts}
        />
      )}

      <CompareModal open={compareOpen} onOpenChange={setCompareOpen} patientId={patientId} />
    </div>
  );
}
