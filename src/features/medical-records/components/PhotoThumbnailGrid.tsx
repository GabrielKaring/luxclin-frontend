"use client";

import Image from "next/image";
import { X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { LuxSignedImage } from "@/shared/ui";
import type { RecordPhoto } from "@/shared/types/medicalRecord";
import { photoAltTexts } from "../lib/photoLabels";

const THUMBNAIL_GRID = "grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2";

const COLUMN_GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2";

export type SavedPhotoSize = "thumbnail" | "column";

interface SavedPhotoGridProps {
  photos: readonly RecordPhoto[];
  size?: SavedPhotoSize;
}

export function SavedPhotoGrid({ photos, size = "thumbnail" }: Readonly<SavedPhotoGridProps>) {
  const altTexts = photoAltTexts(photos);
  const column = size === "column";

  return (
    <div className={column ? COLUMN_GRID : THUMBNAIL_GRID}>
      {photos.map((photo) => (
        <LuxSignedImage
          key={photo.id}
          src={column ? photo.url : photo.thumbnail_url}
          alt={altTexts[photo.id]}
          className={cn("w-full rounded-md", column ? "aspect-[3/4]" : "aspect-square")}
        />
      ))}
    </div>
  );
}

interface PreviewPhotoGridProps {
  previews: readonly string[];
  errorOf: (index: number) => string | undefined;
  onRemove: (index: number) => void;
}

export function PreviewPhotoGrid({ previews, errorOf, onRemove }: Readonly<PreviewPhotoGridProps>) {
  return (
    <div className={THUMBNAIL_GRID}>
      {previews.map((src, index) => {
        const photoError = errorOf(index);
        return (
          <div key={src} className="relative">
            <div className="relative aspect-square w-full">
              <Image
                src={src}
                alt="pré-visualização"
                fill
                sizes="160px"
                loading="eager"
                className={cn("rounded-md object-cover", photoError && "border-2 border-danger-border")}
              />
            </div>
            {photoError && <p className="text-caption text-danger-fg">{photoError}</p>}
            <button
              type="button"
              aria-label={`Remover foto ${index + 1}`}
              onClick={() => onRemove(index)}
              className="absolute -right-1.5 -top-1.5 rounded-full pointer-coarse:right-0 pointer-coarse:rounded-none pointer-coarse:top-0 pointer-coarse:flex pointer-coarse:size-11 pointer-coarse:items-start pointer-coarse:justify-end pointer-coarse:p-1"
            >
              <span className="block rounded-full bg-neutral-800 p-0.5 text-white">
                <X className="size-3" />
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
