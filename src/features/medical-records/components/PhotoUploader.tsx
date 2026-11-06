"use client";

import { useEffect, useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { accessDenialCode } from "@/shared/lib/billing/access-denial";
import { errorCode } from "@/shared/lib/http-error";
import { Button, LuxFileDropzone } from "@/shared/ui";
import type { PhotoType, RecordPhoto } from "@/shared/types/medicalRecord";
import { useUploadPhotos } from "../hooks/useMedicalRecords";
import { PhotoUploadError, RECORD_SAVE_FAILED_MESSAGE } from "../lib/errors";
import { PHOTO_TYPE_LABELS } from "../lib/photoLabels";
import { preparePhotos, type RejectedPhoto } from "../lib/preparePhotos";
import { PreviewPhotoGrid, SavedPhotoGrid, type SavedPhotoSize } from "./PhotoThumbnailGrid";

interface PhotoUploaderProps {
  appointmentId: string;
  recordId?: string | null;
  resolveRecordId?: () => Promise<string>;
  type: PhotoType;
  disabled?: boolean;
  savedPhotos?: readonly RecordPhoto[];
  showLabel?: boolean;
  photoSize?: SavedPhotoSize;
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
  resolveRecordId,
  type,
  disabled,
  savedPhotos = [],
  showLabel = true,
  photoSize,
}: Readonly<PhotoUploaderProps>) {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejected, setRejected] = useState<RejectedPhoto[]>([]);
  const [photoErrors, setPhotoErrors] = useState<ReadonlyMap<File, string>>(new Map());
  const upload = useUploadPhotos();
  const showError = useMutationErrorToast();

  function fail(cause: unknown, fallback: string) {
    if (cause instanceof Error && accessDenialCode(errorCode(cause))) {
      showError(cause);
      return;
    }
    setError(cause instanceof Error ? cause.message : fallback);
  }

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

  async function uploadTarget(): Promise<string | null> {
    if (recordId) return recordId;
    if (!resolveRecordId) return null;

    try {
      return await resolveRecordId();
    } catch (cause) {
      fail(cause, RECORD_SAVE_FAILED_MESSAGE);
      return null;
    }
  }

  async function handleUpload() {
    if (files.length === 0) return;
    const batch = files;
    setProgress(0);
    setError(null);
    setRejected([]);
    setPhotoErrors(new Map());

    const targetId = await uploadTarget();
    if (!targetId) {
      setProgress(null);
      return;
    }

    upload.mutate(
      { appointmentId, recordId: targetId, files: batch, type, onProgress: setProgress },
      {
        onSuccess: () => setFiles((current) => current.filter((file) => !batch.includes(file))),
        onError: (uploadError) => {
          fail(uploadError, uploadError.message);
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
      {showLabel && (
        <span className="text-body-sm font-medium text-neutral-800">Fotos — {PHOTO_TYPE_LABELS[type]}</span>
      )}

      {savedPhotos.length > 0 && <SavedPhotoGrid photos={savedPhotos} size={photoSize} />}

      {savedPhotos.length === 0 && (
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
        <PreviewPhotoGrid
          previews={previews}
          errorOf={(index) => photoErrors.get(files[index])}
          onRemove={(index) =>
            setFiles((current) => {
              const next = current.filter((_, i) => i !== index);
              if (next.length === 0) setError(null);
              return next;
            })
          }
        />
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
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void handleUpload()}
          disabled={disabled || preparing || upload.isPending || progress !== null}
        >
          <Upload className="size-4" />
          {error ? `Enviar novamente ${files.length} foto(s)` : `Enviar ${files.length} foto(s)`}
        </Button>
      )}
    </div>
  );
}
