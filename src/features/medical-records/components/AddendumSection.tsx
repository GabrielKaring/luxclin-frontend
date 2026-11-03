"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useCan } from "@/shared/providers/permissions-provider";
import { Button, Textarea } from "@/shared/ui";
import type { MedicalRecord } from "@/shared/types/medicalRecord";
import { useAddAddendum } from "../hooks/useMedicalRecords";
import { AddendumList } from "./AddendumList";

const TITLE_ID = "addendum-title";

interface AddendumSectionProps {
  recordId: string;
  addenda: MedicalRecord["addenda"];
}

export function AddendumSection({ recordId, addenda }: Readonly<AddendumSectionProps>) {
  const [notes, setNotes] = useState("");
  const addAddendum = useAddAddendum(recordId);
  const canAdd = useCan("medical-records.create");

  function submit() {
    if (notes.trim().length < 3) return;
    addAddendum.mutate({ notes: notes.trim() }, { onSuccess: () => setNotes("") });
  }

  return (
    <div className="flex flex-col gap-2 border-t border-neutral-100 pt-4">
      <p id={TITLE_ID} className="text-h3">
        Adendos
      </p>
      {addenda.length > 0 ? (
        <AddendumList addenda={addenda} />
      ) : (
        <p className="text-caption">Nenhum adendo registrado.</p>
      )}
      {canAdd && (
        <>
          <Textarea
            id="addendum"
            aria-labelledby={TITLE_ID}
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
            <Plus className="size-4" /> {addAddendum.isPending ? "Adicionando..." : "Adicionar adendo"}
          </Button>
        </>
      )}
    </div>
  );
}
