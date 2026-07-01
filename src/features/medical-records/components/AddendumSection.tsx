"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Label, Textarea } from "@/shared/ui";
import type { MedicalRecord } from "@/shared/types/medicalRecord";
import { useAddAddendum } from "../hooks/useMedicalRecords";

interface AddendumSectionProps {
  recordId: string;
  addenda: MedicalRecord["addenda"];
}

/** CA05 — complementa um prontuário finalizado (imutável) com adendos. */
export function AddendumSection({ recordId, addenda }: AddendumSectionProps) {
  const [notes, setNotes] = useState("");
  const addAddendum = useAddAddendum(recordId);

  function submit() {
    if (notes.trim().length < 3) return;
    addAddendum.mutate({ notes: notes.trim() }, { onSuccess: () => setNotes("") });
  }

  return (
    <div className="flex flex-col gap-2 border-t border-neutral-100 pt-4">
      <Label htmlFor="addendum">Adendos</Label>
      {addenda.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {addenda.map((item) => (
            <li key={item.id} className="rounded-md bg-neutral-50 px-3 py-2 text-caption text-neutral-700">
              {item.notes}
            </li>
          ))}
        </ul>
      )}
      <Textarea
        id="addendum"
        rows={2}
        value={notes}
        placeholder="Adicione um complemento ao prontuário finalizado..."
        onChange={(event) => setNotes(event.target.value)}
      />
      <Button
        size="sm"
        variant="secondary"
        className="self-end"
        disabled={notes.trim().length < 3 || addAddendum.isPending}
        onClick={submit}
      >
        <Plus className="size-4" /> Adicionar adendo
      </Button>
    </div>
  );
}
