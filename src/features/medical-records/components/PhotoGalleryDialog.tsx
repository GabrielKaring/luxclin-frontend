"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  LuxPhotoLightbox,
  LuxSignedImage,
} from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import type { RecordPhoto } from "@/shared/types/medicalRecord";
import { PHOTO_TYPE_LABELS, PHOTO_TYPES, photoAltTexts } from "../lib/photoLabels";

interface PhotoGalleryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  photos: RecordPhoto[];
}

export function PhotoGalleryDialog({
  open,
  onOpenChange,
  title,
  description,
  photos,
}: Readonly<PhotoGalleryDialogProps>) {
  const [zoomedId, setZoomedId] = useState<string | null>(null);
  const altTexts = photoAltTexts(photos);
  const zoomed = photos.find((photo) => photo.id === zoomedId);
  const bothSides = PHOTO_TYPES.every((type) => photos.some((photo) => photo.type === type));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90dvh] w-[90vw] max-w-none flex-col">
        <DialogHeader className="pr-8">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className={cn("grid grid-cols-1 items-start gap-5", bothSides && "md:grid-cols-2")}>
          {PHOTO_TYPES.map((type) => {
            const group = photos.filter((photo) => photo.type === type);
            if (group.length === 0) return null;

            return (
              <section key={type} className="flex min-w-0 flex-col gap-2">
                <h3 className="text-body-sm font-medium text-neutral-800">
                  {PHOTO_TYPE_LABELS[type]}
                </h3>
                <div className="flex flex-col gap-3">
                  {group.map((photo) => (
                    <LuxSignedImage
                      key={photo.id}
                      src={photo.url}
                      alt={altTexts[photo.id]}
                      label={`Ampliar ${altTexts[photo.id].toLowerCase()}`}
                      className="w-full rounded-card bg-surface-sunken focus-visible:ring-ink"
                      imageClassName="max-h-[70dvh] object-contain"
                      onClick={() => setZoomedId(photo.id)}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>

        {zoomed && (
          <LuxPhotoLightbox
            open
            onOpenChange={(next) => !next && setZoomedId(null)}
            src={zoomed.url}
            photoId={zoomed.id}
            alt={altTexts[zoomed.id]}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
