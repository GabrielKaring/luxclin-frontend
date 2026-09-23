import type { RecordAddendum } from "@/shared/types/medicalRecord";
import { AddendumList } from "./AddendumList";

interface TimelineEntryDetailsProps {
  notes: string;
  addenda: RecordAddendum[];
}

export function TimelineEntryDetails({ notes, addenda }: Readonly<TimelineEntryDetailsProps>) {
  return (
    <>
      {notes && <p className="text-body-sm leading-relaxed text-neutral-800">{notes}</p>}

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
