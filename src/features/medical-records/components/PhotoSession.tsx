"use client";

import { ImagePlus } from "lucide-react";
import { Button, LuxSignedImage } from "@/shared/ui";
import { calendarDate } from "@/shared/lib/datetime";
import { formatDate } from "@/shared/lib/utils";
import type { RecordPhoto, TimelineEntry } from "@/shared/types/medicalRecord";
import { PHOTO_TYPE_LABELS, PHOTO_TYPES, photoAltTexts } from "../lib/photoLabels";

interface PhotoSessionProps {
  entry: TimelineEntry;
  timeZone?: string;
  onOpen: () => void;
  onAddPhotos?: () => void;
}

export function PhotoSession({ entry, timeZone, onOpen, onAddPhotos }: Readonly<PhotoSessionProps>) {
  const photos = entry.photos ?? [];
  const altTexts = photoAltTexts(photos);
  const label = entry.procedure_name ?? "Atendimento";

  return (
    <section className="flex flex-col gap-2">
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 className="text-body-sm font-medium text-neutral-800">{label}</h3>
        <span className="text-caption">{formatDate(calendarDate(entry.date, timeZone))}</span>
        {onAddPhotos && (
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            aria-label={`Adicionar fotos em ${label}`}
            onClick={onAddPhotos}
          >
            <ImagePlus className="size-4" />
            Adicionar fotos
          </Button>
        )}
      </header>

      {photos.length === 0 ? (
        <p className="text-body-sm text-neutral-600">Nenhuma foto nesta sessão ainda.</p>
      ) : (
        <div className="flex flex-wrap gap-4">
          {PHOTO_TYPES.map((type) => (
            <PhotoGroup
              key={type}
              label={PHOTO_TYPE_LABELS[type]}
              photos={photos.filter((photo) => photo.type === type)}
              altTexts={altTexts}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function PhotoGroup({
  label,
  photos,
  altTexts,
  onOpen,
}: Readonly<{
  label: string;
  photos: RecordPhoto[];
  altTexts: Record<string, string>;
  onOpen: () => void;
}>) {
  if (photos.length === 0) return null;

  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="text-caption font-medium">{label}</h4>
      <div className="flex flex-wrap gap-2">
        {photos.map((photo) => (
          <LuxSignedImage
            key={photo.id}
            src={photo.thumbnail_url}
            alt={altTexts[photo.id]}
            className="size-20"
            onClick={onOpen}
          />
        ))}
      </div>
    </div>
  );
}
