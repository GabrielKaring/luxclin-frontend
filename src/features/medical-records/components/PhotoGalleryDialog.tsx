"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  LuxSignedImage,
} from "@/shared/ui";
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
  const altTexts = photoAltTexts(photos);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {PHOTO_TYPES.map((type) => {
            const group = photos.filter((photo) => photo.type === type);
            if (group.length === 0) return null;

            return (
              <section key={type} className="flex flex-col gap-2">
                <h3 className="text-body-sm font-medium text-neutral-800">
                  {PHOTO_TYPE_LABELS[type]}
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {group.map((photo) => (
                    <LuxSignedImage
                      key={photo.id}
                      src={photo.url}
                      alt={altTexts[photo.id]}
                      className="aspect-square w-full rounded-md"
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
