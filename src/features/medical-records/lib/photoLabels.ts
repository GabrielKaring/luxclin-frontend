import type { PhotoType, RecordPhoto } from "@/shared/types/medicalRecord";

export const PHOTO_TYPE_LABELS: Record<PhotoType, string> = {
  before: "Antes",
  after: "Depois",
};

export const PHOTO_TYPES: readonly PhotoType[] = ["before", "after"];

export function photoAltTexts(photos: readonly RecordPhoto[]): Record<string, string> {
  const seen: Record<PhotoType, number> = { before: 0, after: 0 };

  return photos.reduce<Record<string, string>>((texts, photo) => {
    seen[photo.type] += 1;
    texts[photo.id] = `Foto ${PHOTO_TYPE_LABELS[photo.type].toLowerCase()} ${seen[photo.type]}`;
    return texts;
  }, {});
}
