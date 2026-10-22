"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/shared/lib/utils";
import { Button, LuxFileDropzone, LuxSignedImage } from "@/shared/ui";
import type { PhotoType, RecordPhoto } from "@/shared/types/medicalRecord";
import { useUploadPhotos } from "../hooks/useMedicalRecords";
import { PhotoUploadError } from "../lib/errors";
import { PHOTO_TYPE_LABELS, photoAltTexts } from "../lib/photoLabels";
import { preparePhotos, type RejectedPhoto } from "../lib/preparePhotos";

interface PhotoUploaderProps {
  appointmentId: string;
  recordId: string;
  type: PhotoType;
  disabled?: boolean;
  savedPhotos?: readonly RecordPhoto[];
  showEmptyNotice?: boolean;
}

const MAX_PHOTOS = 10;
const ACCEPTED = "image/*,.heic,.heif";
const HEIF_EXTENSION = /\.(heic|heif)$/i;

function isPhoto(file: File): boolean {
  return file.type.startsWith("image/") || HEIF_EXTENSION.test(file.name);
}

export function PhotoUploader({
  appointmentId,
  recordId,
  type,
  disabled,
  savedPhotos = [],
  showEmptyNotice = true,
}: Readonly<PhotoUploaderProps>) {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejected, setRejected] = useState<RejectedPhoto[]>([]);
  const [photoErrors, setPhotoErrors] = useState<ReadonlyMap<File, string>>(new Map());
  const upload = useUploadPhotos();
  const savedPhotoAltTexts = photoAltTexts(savedPhotos);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  async function addFiles(incoming: File[]) {
    const photos = incoming.filter(isPhoto);
    if (photos.length < incoming.length) {
      toast.warning("Apenas imagens são aceitas.");
    }
    if (photos.length === 0) return;
    const room = MAX_PHOTOS - files.length;
    if (photos.length > room) {
      toast.warning("Máximo de 10 fotos por envio — as excedentes foram descartadas.");
    }
    if (room <= 0) return;

    setError(null);
    setRejected([]);
    setPreparing(true);
    const batch = await preparePhotos(photos.slice(0, room));
    setPreparing(false);
    setRejected(batch.rejected);
    setFiles((current) => [...current, ...batch.prepared].slice(0, MAX_PHOTOS));
  }

  function handleUpload() {
    if (files.length === 0) return;
    const batch = files;
    setProgress(0);
    setError(null);
    setRejected([]);
    setPhotoErrors(new Map());
    upload.mutate(
      { appointmentId, recordId, files: batch, type, onProgress: setProgress },
      {
        onSuccess: () => setFiles((current) => current.filter((file) => !batch.includes(file))),
        onError: (uploadError) => {
          setError(uploadError.message);
          if (uploadError instanceof PhotoUploadError) {
            setPhotoErrors(
              new Map([...uploadError.photoErrors].map(([index, message]) => [batch[index], message] as const)),
            );
          }
        },
        onSettled: () => setProgress(null),
      },
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-body-sm font-medium text-neutral-800">Fotos — {PHOTO_TYPE_LABELS[type]}</span>

      {savedPhotos.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {savedPhotos.map((photo) => (
            <LuxSignedImage
              key={photo.id}
              src={photo.thumbnail_url}
              alt={savedPhotoAltTexts[photo.id]}
              className="h-16 w-full rounded-md"
            />
          ))}
        </div>
      )}

      {savedPhotos.length === 0 && showEmptyNotice && (
        <p className="text-caption">
          Nenhuma foto de {PHOTO_TYPE_LABELS[type].toLowerCase()} registrada
        </p>
      )}

      {!disabled && (
        <LuxFileDropzone
          onFiles={(picked) => void addFiles(picked)}
          accept={ACCEPTED}
          multiple
          disabled={preparing}
          label="Arraste imagens ou clique para selecionar"
        />
      )}

      {previews.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {previews.map((src, index) => {
            const photoError = photoErrors.get(files[index]);
            return (
              <div key={src} className="relative">
                <div className="relative h-16 w-full">
                  <Image
                    src={src}
                    alt="pré-visualização"
                    fill
                    sizes="80px"
                    loading="eager"
                    className={cn("rounded-md object-cover", photoError && "border-2 border-danger-border")}
                  />
                </div>
                {photoError && <p className="text-caption text-danger-fg">{photoError}</p>}
                <button
                  type="button"
                  aria-label={`Remover foto ${index + 1}`}
                  onClick={() =>
                    setFiles((current) => {
                      const next = current.filter((_, i) => i !== index);
                      if (next.length === 0) setError(null);
                      return next;
                    })
                  }
                  className="absolute -right-1.5 -top-1.5 rounded-full bg-neutral-800 p-0.5 text-white"
                >
                  <X className="size-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {preparing && (
        <p className="text-caption">Comprimindo imagens…</p>
      )}

      {rejected.length > 0 && (
        <div role="alert">
          <ul className="flex flex-col gap-1">
            {rejected.map((photo, index) => (
              <li key={`${index}-${photo.name}`} className="text-caption text-danger-fg">
                <span className="font-medium">{photo.name}</span> — {photo.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {progress !== null && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
          <div className="h-full bg-primary-600 transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}

      {error && (
        <p className="text-caption text-danger-fg" role="alert">
          {error}
        </p>
      )}

      {files.length > 0 && (
        <Button size="sm" variant="secondary" onClick={handleUpload} disabled={disabled || preparing || upload.isPending}>
          <Upload className="size-4" />
          {error ? `Enviar novamente ${files.length} foto(s)` : `Enviar ${files.length} foto(s)`}
        </Button>
      )}
    </div>
  );
}
