"use client";

import { useState } from "react";
import { Card, LuxPhotoLightbox, LuxSignedImage } from "@/shared/ui";
import { calendarDate } from "@/shared/lib/datetime";
import { formatDate } from "@/shared/lib/utils";
import type { RecordPhoto, TimelineEntry } from "@/shared/types/medicalRecord";
import { highlightPhotos } from "../lib/latestPhotoSession";
import { PHOTO_TYPE_LABELS, PHOTO_TYPES } from "../lib/photoLabels";

interface LatestPhotosHighlightProps {
  entry: TimelineEntry;
  timeZone?: string;
}

export function LatestPhotosHighlight({ entry, timeZone }: Readonly<LatestPhotosHighlightProps>) {
  const [zoomed, setZoomed] = useState<{ photo: RecordPhoto; alt: string } | null>(null);
  const chosen = highlightPhotos(entry.photos ?? []);
  const procedure = entry.procedure_name ?? "Atendimento";
  const formattedDate = formatDate(calendarDate(entry.date, timeZone));

  return (
    <Card hero className="flex flex-col gap-4 p-5">
      <header className="flex flex-col gap-1">
        <span className="text-eyebrow">Última sessão com fotos</span>
        <h3 className="text-h2 text-neutral-900">{procedure}</h3>
        <span className="text-caption">{formattedDate}</span>
      </header>

      <div className="grid grid-cols-2 gap-3">
        {PHOTO_TYPES.map((type) => {
          const photo = chosen[type];
          const moment = PHOTO_TYPE_LABELS[type];
          const alt = `Foto ${moment.toLowerCase()} do atendimento de ${formattedDate}`;

          return (
            <figure key={type} className="flex min-w-0 flex-col gap-1.5">
              <figcaption className="text-caption font-medium">{moment}</figcaption>
              {photo ? (
                <LuxSignedImage
                  src={photo.url}
                  alt={alt}
                  label={`Ampliar foto ${moment.toLowerCase()}, ${formattedDate}`}
                  className="h-48 w-full rounded-card bg-surface-sunken focus-visible:ring-ink sm:h-72"
                  imageClassName="object-contain"
                  onClick={() => setZoomed({ photo, alt })}
                />
              ) : (
                <div className="flex h-48 items-center justify-center rounded-card bg-surface-sunken p-3 text-center sm:h-72">
                  <span className="text-caption">Sem foto de {moment.toLowerCase()} nesta sessão</span>
                </div>
              )}
            </figure>
          );
        })}
      </div>

      {zoomed && (
        <LuxPhotoLightbox
          open
          onOpenChange={(next) => !next && setZoomed(null)}
          src={zoomed.photo.url}
          photoId={zoomed.photo.id}
          alt={zoomed.alt}
        />
      )}
    </Card>
  );
}
