"use client";

import { FileText } from "lucide-react";
import { Button } from "@/shared/ui";
import { allowsMedicalRecord } from "@/shared/types/appointment";

interface MedicalRecordButtonProps {
  appointmentStatus?: string;
  onOpen: () => void;
}

export function MedicalRecordButton({ appointmentStatus, onOpen }: MedicalRecordButtonProps) {
  const enabled = allowsMedicalRecord(appointmentStatus);

  return (
    <Button variant="secondary" size="sm" onClick={onOpen} disabled={!enabled}>
      <FileText className="size-4" /> Prontuário
    </Button>
  );
}
