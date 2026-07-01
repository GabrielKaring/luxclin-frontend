"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui";
import type { PhotoType, TimelineEntry } from "@/shared/types/medicalRecord";

interface CompareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: TimelineEntry[];
}

export function CompareModal({ open, onOpenChange, entries }: CompareModalProps) {
  const [beforeId, setBeforeId] = useState<string>("");
  const [afterId, setAfterId] = useState<string>("");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onOpenChange(false);
    }
    if (open) document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  if (!open) return null;

  const beforePhoto = photoFor(entries, beforeId, "before");
  const afterPhoto = photoFor(entries, afterId, "after");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => onOpenChange(false)}>
      <div className="w-full max-w-3xl rounded-xl bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-h3 font-semibold">Comparar evolução</h2>
          <button type="button" onClick={() => onOpenChange(false)} aria-label="Fechar">
            <X className="size-5 text-neutral-500" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <ComparePane
            label="Antes"
            value={beforeId}
            onChange={setBeforeId}
            entries={entries}
            photoUrl={beforePhoto}
          />
          <ComparePane
            label="Depois"
            value={afterId}
            onChange={setAfterId}
            entries={entries}
            photoUrl={afterPhoto}
          />
        </div>
      </div>
    </div>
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
