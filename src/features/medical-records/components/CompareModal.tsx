"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import type { PhotoType, TimelineEntry } from "@/shared/types/medicalRecord";
import { usePatientTimeline } from "../hooks/useMedicalRecords";

interface CompareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
}

export function CompareModal({ open, onOpenChange, patientId }: CompareModalProps) {
  const { data: entries = [] } = usePatientTimeline(patientId);
  const [beforeId, setBeforeId] = useState<string>("");
  const [afterId, setAfterId] = useState<string>("");

  const beforePhoto = photoFor(entries, beforeId, "before");
  const afterPhoto = photoFor(entries, afterId, "after");

  // Zera as seleções ao fechar, para não reabrir apontando para sessões antigas.
  function handleOpenChange(next: boolean) {
    if (!next) {
      setBeforeId("");
      setAfterId("");
    }
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Comparar evolução</DialogTitle>
          <DialogDescription>
            Selecione duas sessões para comparar as fotos de antes e depois.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4">
          <ComparePane label="Antes" value={beforeId} onChange={setBeforeId} entries={entries} photoUrl={beforePhoto} />
          <ComparePane label="Depois" value={afterId} onChange={setAfterId} entries={entries} photoUrl={afterPhoto} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ComparePane({
  label,
  value,
  onChange,
  entries,
  photoUrl,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  entries: TimelineEntry[];
  photoUrl?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-body-sm font-medium text-neutral-700">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="Selecione a sessão" />
        </SelectTrigger>
        <SelectContent>
          {entries.map((entry) => (
            <SelectItem key={entry.id} value={entry.id}>
              {new Date(entry.date).toLocaleDateString("pt-BR")} — {entry.procedure_name ?? "Atendimento"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-neutral-100">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="text-caption text-neutral-400">Sem foto {label.toLowerCase()}</span>
        )}
      </div>
    </div>
  );
}

function photoFor(entries: TimelineEntry[], entryId: string, type: PhotoType): string | undefined {
  const entry = entries.find((item) => item.id === entryId);
  return entry?.photos.find((photo) => photo.type === type)?.url;
}
