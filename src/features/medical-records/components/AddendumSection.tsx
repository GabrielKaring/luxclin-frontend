"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Button, Label, Textarea } from "@/shared/ui";
import { formatDateTime } from "@/shared/lib/utils";
import type { MedicalRecord } from "@/shared/types/medicalRecord";
import { useAddAddendum } from "../hooks/useMedicalRecords";

interface AddendumSectionProps {
  recordId: string;
  addenda: MedicalRecord["addenda"];
}

/** Complementa um prontuário finalizado (imutável) com adendos. */
export function AddendumSection({ recordId, addenda }: Readonly<AddendumSectionProps>) {
  const [notes, setNotes] = useState("");
  const addAddendum = useAddAddendum(recordId);

  const ordered = useMemo(
    () =>
      [...addenda].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      ),
    [addenda]
  );

  function submit() {
    if (notes.trim().length < 3) return;
    addAddendum.mutate({ notes: notes.trim() }, { onSuccess: () => setNotes("") });
  }

  return (
    <div className="flex flex-col gap-2 border-t border-neutral-100 pt-4">
      <Label htmlFor="addendum">Adendos</Label>
      {ordered.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {ordered.map((item) => (
            <li key={item.id} className="rounded-md bg-neutral-50 px-3 py-2 text-caption text-neutral-700">
              <p className="leading-relaxed">{item.notes}</p>
              <p className="mt-1 text-neutral-500">
                {item.author_name ?? "Autor não identificado"} · {formatDateTime(item.created_at)}
              </p>
            </li>
          ))}
        </ul>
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
