import type { RecordAddendum } from "@/shared/types/medicalRecord";
import { AddendumList } from "./AddendumList";

interface TimelineEntryDetailsProps {
  notes: string;
  addenda: RecordAddendum[];
}

export function TimelineEntryDetails({ notes, addenda }: Readonly<TimelineEntryDetailsProps>) {
  return (
    <>
      {notes && <p className="text-caption leading-relaxed text-neutral-600">{notes}</p>}

      {addenda.length > 0 && (
        <div className="mt-3 border-t border-neutral-100 pt-3">
          <p className="text-caption font-medium text-neutral-500">Adendos</p>
          <div className="mt-1.5">
            <AddendumList addenda={addenda} label="Adendos" />
          </div>
        </div>
      )}
    </>
  );
}
