"use client";

import { FileText } from "lucide-react";
import { Button } from "@/shared/ui";

interface MedicalRecordButtonProps {
  appointmentStatus?: string;
  onOpen: () => void;
}

/**
 * CA01: o acesso ao prontuário só é liberado quando o atendimento está
 * em andamento (in_progress) ou concluído (completed).
 */
const ENABLED_STATUSES = ["in_progress", "completed"];

export function MedicalRecordButton({ appointmentStatus, onOpen }: MedicalRecordButtonProps) {
  const enabled = ENABLED_STATUSES.includes(appointmentStatus ?? "");

  return (
    <Button variant="secondary" size="sm" onClick={onOpen} disabled={!enabled}>
      <FileText className="size-4" /> Prontuário
    </Button>
  );
}
