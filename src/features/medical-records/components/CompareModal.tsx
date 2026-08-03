"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  LuxSignedImage,
} from "@/shared/ui";
import type { PhotoType, TimelineEntry } from "@/shared/types/medicalRecord";
import { formatDate } from "@/shared/lib/utils";
import { usePatientTimeline } from "../hooks/useMedicalRecords";

interface CompareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  sessionAId: string;
  sessionBId: string;
}

export function CompareModal({
  open,
  onOpenChange,
  patientId,
  sessionAId,
  sessionBId,
}: Readonly<CompareModalProps>) {
  const { data: entries = [] } = usePatientTimeline(patientId);

  const sessionA = entries.find((entry) => entry.id === sessionAId);
  const sessionB = entries.find((entry) => entry.id === sessionBId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Comparar evolução</DialogTitle>
          <DialogDescription>
            Fotos de antes e depois das duas sessões selecionadas.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4">
          <ComparePane label="Antes" session={sessionA} type="before" />
          <ComparePane label="Depois" session={sessionB} type="after" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ComparePane({
  label,
  session,
  type,
}: Readonly<{ label: string; session?: TimelineEntry; type: PhotoType }>) {
  const photoUrl = session?.photos.find((photo) => photo.type === type)?.url;

  return (
    <div className="flex flex-col gap-2">
      <div>
        <span className="text-body-sm font-medium text-neutral-700">{label}</span>
        {session && (
          <p className="text-caption text-neutral-500">
            {formatDate(session.date)} — {session.procedure_name ?? "Atendimento"}
          </p>
        )}
      </div>
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-neutral-100">
        {photoUrl ? (
          <LuxSignedImage src={photoUrl} alt={label} className="h-full w-full" />
        ) : (
          <span className="text-caption text-neutral-400">Sem foto {label.toLowerCase()}</span>
        )}
      </div>
    </div>
  );
}
