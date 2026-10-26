import type { RecordAddendum } from "@/shared/types/medicalRecord";
import { AddendumList } from "./AddendumList";

export function RecordNotesText({ text }: Readonly<{ text: string | null }>) {
  if (!text) {
    return <p className="text-body-sm italic text-neutral-600">Evolução ainda não registrada</p>;
  }

  return <p className="text-body-sm leading-relaxed text-neutral-800">{text}</p>;
}

interface TimelineEntryDetailsProps {
  notes: string | null;
  addenda: RecordAddendum[];
}

export function TimelineEntryDetails({ notes, addenda }: Readonly<TimelineEntryDetailsProps>) {
  return (
    <>
      <RecordNotesText text={notes} />

      {addenda.length > 0 && (
        <div className="mt-3 border-t border-neutral-100 pt-3">
          <p className="text-h3">Adendos</p>
          <div className="mt-1.5">
            <AddendumList addenda={addenda} label="Adendos" />
          </div>
        </div>
      )}
    </>
  );
}
