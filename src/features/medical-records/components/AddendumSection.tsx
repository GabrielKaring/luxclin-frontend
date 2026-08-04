"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Label, Textarea } from "@/shared/ui";
import type { MedicalRecord } from "@/shared/types/medicalRecord";
import { useAddAddendum } from "../hooks/useMedicalRecords";
import { AddendumList } from "./AddendumList";

interface AddendumSectionProps {
  recordId: string;
  addenda: MedicalRecord["addenda"];
}

/** Complementa um prontuário finalizado (imutável) com adendos. */
export function AddendumSection({ recordId, addenda }: Readonly<AddendumSectionProps>) {
  const [notes, setNotes] = useState("");
  const addAddendum = useAddAddendum(recordId);

  function submit() {
    if (notes.trim().length < 3) return;
    addAddendum.mutate({ notes: notes.trim() }, { onSuccess: () => setNotes("") });
  }

  return (
    <div className="flex flex-col gap-2 border-t border-neutral-100 pt-4">
      <Label htmlFor="addendum">Adendos</Label>
      {addenda.length > 0 ? (
        <AddendumList addenda={addenda} />
      ) : (
        <p className="text-caption text-neutral-500">Nenhum adendo registrado.</p>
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
