import type { PhotoType, RecordPhoto, TimelineEntry } from "@/shared/types/medicalRecord";

export function latestPhotoSession(entries: readonly TimelineEntry[]): TimelineEntry | null {
  return entries.reduce<TimelineEntry | null>((latest, entry) => {
    if ((entry.photos ?? []).length === 0) return latest;
    if (!latest || Date.parse(entry.date) > Date.parse(latest.date)) return entry;
    return latest;
  }, null);
}

function byUploadOrder(a: RecordPhoto, b: RecordPhoto): number {
  const byDate = Date.parse(a.created_at) - Date.parse(b.created_at);
  if (byDate !== 0) return byDate;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

export function highlightPhotos(photos: readonly RecordPhoto[]): Record<PhotoType, RecordPhoto | undefined> {
  const ofType = (type: PhotoType) => photos.filter((photo) => photo.type === type).sort(byUploadOrder);
  const before = ofType("before");
  const after = ofType("after");
  return { before: before[0], after: after[after.length - 1] };
}
