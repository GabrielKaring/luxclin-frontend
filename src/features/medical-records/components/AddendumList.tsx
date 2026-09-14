import { formatDateTime } from "@/shared/lib/utils";
import type { RecordAddendum } from "@/shared/types/medicalRecord";

interface AddendumListProps {
  addenda: RecordAddendum[];
  label?: string;
}

export function AddendumList({ addenda, label }: Readonly<AddendumListProps>) {
  const ordered = [...addenda].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  return (
    <ul aria-label={label} className="flex flex-col gap-1.5">
      {ordered.map((addendum) => (
        <li
          key={addendum.id}
          className="rounded-md bg-neutral-50 px-3 py-2 text-caption text-neutral-800"
        >
          <p className="leading-relaxed">{addendum.notes}</p>
          <p className="mt-1 text-neutral-600">
            {addendum.author_name ?? "Autor não identificado"} ·{" "}
            {formatDateTime(addendum.created_at)}
          </p>
        </li>
      ))}
    </ul>
  );
}
