import { formatDateTime } from "@/shared/lib/utils";
import type { RecordAddendum } from "@/shared/types/medicalRecord";

interface TimelineEntryDetailsProps {
  notes: string;
  addenda: RecordAddendum[];
}

export function TimelineEntryDetails({ notes, addenda }: Readonly<TimelineEntryDetailsProps>) {
  const ordered = [...addenda].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  return (
    <>
      {notes && <p className="text-caption leading-relaxed text-neutral-600">{notes}</p>}

      {ordered.length > 0 && (
        <div className="mt-3 border-t border-neutral-100 pt-3">
          <p className="text-caption font-medium text-neutral-500">Adendos</p>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {ordered.map((addendum) => (
              <li
                key={addendum.id}
                className="rounded-md bg-neutral-50 px-3 py-2 text-caption text-neutral-700"
              >
                <p className="leading-relaxed">{addendum.notes}</p>
                <p className="mt-1 text-neutral-500">
                  {addendum.author_name ?? "Autor não identificado"} ·{" "}
                  {formatDateTime(addendum.created_at)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
