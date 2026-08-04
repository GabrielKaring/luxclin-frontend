interface TimelineEntryDetailsProps {
  notes: string;
}

export function TimelineEntryDetails({ notes }: Readonly<TimelineEntryDetailsProps>) {
  if (!notes) {
    return null;
  }

  return <p className="text-caption leading-relaxed text-neutral-600">{notes}</p>;
}
