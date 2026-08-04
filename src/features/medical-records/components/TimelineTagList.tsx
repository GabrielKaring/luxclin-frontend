import { LuxBadge, type LuxBadgeVariant } from "@/shared/ui";

interface TimelineTagListProps {
  label: string;
  items: string[] | undefined;
  variant: LuxBadgeVariant;
  limit?: number;
}

export function TimelineTagList({
  label,
  items,
  variant,
  limit,
}: Readonly<TimelineTagListProps>) {
  const tags = items ?? [];
  if (tags.length === 0) {
    return null;
  }

  const visible = limit ? tags.slice(0, limit) : tags;
  const hiddenCount = tags.length - visible.length;

  return (
    <div className="mt-3">
      <p className="text-caption font-medium text-neutral-500">{label}</p>
      <ul aria-label={label} className="mt-1 flex flex-wrap gap-1.5">
        {visible.map((item, index) => (
          <li key={`${index}-${item}`}>
            <LuxBadge variant={variant}>{item}</LuxBadge>
          </li>
        ))}
        {hiddenCount > 0 && (
          <li>
            <LuxBadge variant={variant}>+ {hiddenCount}</LuxBadge>
          </li>
        )}
      </ul>
    </div>
  );
}
