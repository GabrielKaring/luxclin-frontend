"use client";

import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { LuxPageHeader } from "@/shared/ui";
import { MedicalRecordButton } from "@/features/medical-records/components/MedicalRecordButton";
import { RecordFormDrawer } from "@/features/medical-records/components/RecordFormDrawer";
import { PatientTimeline } from "@/features/medical-records/components/PatientTimeline";
import { CompareModal } from "@/features/medical-records/components/CompareModal";
import { usePatientTimeline } from "@/features/medical-records/hooks/useMedicalRecords";

export default function MedicalRecordsPage() {
  const params = useParams<{ patientId: string }>();
  const searchParams = useSearchParams();
  const patientId = params.patientId;
  const appointmentId = searchParams.get("appointment") ?? "";
  const appointmentStatus = searchParams.get("status") ?? undefined;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);

  // Prontuário já criado para o atendimento atual (rascunho ou finalizado),
  // para o drawer refletir o estado real mesmo após reload/reabertura.
  const { data: timeline } = usePatientTimeline(patientId);
  const existingRecord = timeline?.find((entry) => entry.appointment_id === appointmentId);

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

      {appointmentId && (
        <RecordFormDrawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          appointmentId={appointmentId}
          existingRecord={existingRecord}
        />
      )}

      <CompareModal open={compareOpen} onOpenChange={setCompareOpen} patientId={patientId} />
    </div>
  );
}
