"use client";

import { useEffect, useState } from "react";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button, LuxFileDropzone, LuxSignedImage } from "@/shared/ui";
import type { PhotoType, RecordPhoto } from "@/shared/types/medicalRecord";
import { useUploadPhotos } from "../hooks/useMedicalRecords";
import { PHOTO_TYPE_LABELS, photoAltTexts } from "../lib/photoLabels";

interface PhotoUploaderProps {
  appointmentId: string;
  recordId: string;
  type: PhotoType;
  disabled?: boolean;
  savedPhotos?: readonly RecordPhoto[];
  showEmptyNotice?: boolean;
}

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png"]);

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
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const upload = useUploadPhotos();
  const savedPhotoAltTexts = photoAltTexts(savedPhotos);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  function addFiles(incoming: File[]) {
    const images = incoming.filter((file) => ACCEPTED_TYPES.has(file.type));
    if (images.length < incoming.length) {
      toast.warning("Apenas imagens JPEG ou PNG são aceitas.");
    }
    if (images.length === 0) return;
    if (files.length + images.length > 10) {
      toast.warning("Máximo de 10 fotos por envio — as excedentes foram descartadas.");
    }
    setError(null);
    setFiles((current) => [...current, ...images].slice(0, 10));
  }

  function handleUpload() {
    if (files.length === 0) return;
    const batch = files;
    setCompressing(true);
    setProgress(0);
    setError(null);
    upload.mutate(
      {
        appointmentId,
        recordId,
        files: batch,
        type,
        onProgress: (percent) => {
          setCompressing(false);
          setProgress(percent);
        },
      },
      {
        // Remove apenas o lote enviado — preserva arquivos adicionados durante o upload.
        onSuccess: () => setFiles((current) => current.filter((file) => !batch.includes(file))),
        onError: (uploadError) => setError(uploadError.message),
        onSettled: () => {
          setProgress(null);
          setCompressing(false);
        },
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
        <p className="text-caption text-neutral-500">
          Nenhuma foto de {PHOTO_TYPE_LABELS[type].toLowerCase()} registrada
        </p>
      )}

      {!disabled && (
        <LuxFileDropzone
          onFiles={addFiles}
          accept="image/jpeg,image/png"
          multiple
          label="Arraste imagens ou clique para selecionar"
        />
      )}

      {previews.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {previews.map((src, index) => (
            <div key={src} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="pré-visualização" className="h-16 w-full rounded-md object-cover" />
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
          ))}
        </div>
      )}

      {compressing && (
        <p className="text-caption text-neutral-500">Comprimindo imagens…</p>
      )}

      {progress !== null && !compressing && (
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
        <Button size="sm" variant="secondary" onClick={handleUpload} disabled={disabled || upload.isPending}>
          <Upload className="size-4" />
          {error ? `Enviar novamente ${files.length} foto(s)` : `Enviar ${files.length} foto(s)`}
        </Button>
      )}
    </div>
  );
}
