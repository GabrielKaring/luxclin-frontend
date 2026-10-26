"use client";

import { ImageOff } from "lucide-react";
import { LuxSignedImage } from "@/shared/ui";
import type { RecordPhoto } from "@/shared/types/medicalRecord";
import { photoAltTexts } from "../lib/photoLabels";

const VISIBLE_THUMBNAILS = 4;

interface TimelinePhotoStripProps {
  photos: RecordPhoto[];
  onOpen: () => void;
}

export function TimelinePhotoStrip({ photos, onOpen }: Readonly<TimelinePhotoStripProps>) {
  if (photos.length === 0) {
    return (
      <p className="mt-3 flex items-center gap-1 text-caption">
        <ImageOff className="size-3.5" /> Sem fotos
      </p>
    );
  }

  const thumbnails = photos.slice(0, VISIBLE_THUMBNAILS);
  const hiddenCount = photos.length - thumbnails.length;
  const altTexts = photoAltTexts(photos);

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {thumbnails.map((photo) => (
        <LuxSignedImage
          key={photo.id}
          src={photo.thumbnail_url}
          alt={altTexts[photo.id]}
          className="size-14"
          onClick={onOpen}
        />
      ))}
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={onOpen}
          className="size-14 rounded-md bg-neutral-100 text-caption font-medium hover:bg-neutral-200"
        >
          + {hiddenCount} foto{hiddenCount > 1 ? "s" : ""}
        </button>
      )}
    </div>
  );
}
