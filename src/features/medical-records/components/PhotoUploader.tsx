"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/shared/ui";
import type { PhotoType } from "@/shared/types/medicalRecord";
import { useUploadPhotos } from "../hooks/useMedicalRecords";

interface PhotoUploaderProps {
  appointmentId: string;
  recordId: string;
  type: PhotoType;
  disabled?: boolean;
}

const LABELS: Record<PhotoType, string> = { before: "Antes", after: "Depois" };

export function PhotoUploader({ appointmentId, recordId, type, disabled }: PhotoUploaderProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [compressing, setCompressing] = useState(false);
  const upload = useUploadPhotos();

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  function addFiles(incoming: FileList | null) {
    if (!incoming) return;
    const images = Array.from(incoming).filter((file) => file.type.startsWith("image/"));
    if (images.length === 0) return;
    if (files.length + images.length > 10) {
      toast.warning("Máximo de 10 fotos por envio — as excedentes foram descartadas.");
    }
    setFiles((current) => [...current, ...images].slice(0, 10));
  }

  function handleUpload() {
    if (files.length === 0) return;
    const batch = files;
    setCompressing(true);
    setProgress(0);
    upload.mutate(
      {
        appointmentId,
        recordId,
        files: batch,
        type,
        onProgress: (percent) => {
          // A primeira notificação de progresso marca o fim da compressão.
          setCompressing(false);
          setProgress(percent);
        },
      },
      {
        // Remove apenas o lote enviado — preserva arquivos adicionados durante o upload.
        onSuccess: () => setFiles((current) => current.filter((file) => !batch.includes(file))),
        onSettled: () => {
          setProgress(null);
          setCompressing(false);
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-body-sm font-medium text-neutral-800">Fotos — {LABELS[type]}</span>

      <label
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          if (!disabled) addFiles(event.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-neutral-200 px-4 py-6 text-center ${
          disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-primary-400"
        }`}
      >
        <ImagePlus className="size-5 text-neutral-400" />
        <span className="text-caption text-neutral-600">Arraste imagens ou clique para selecionar</span>
        <input
          type="file"
          accept="image/jpeg,image/png"
          multiple
          disabled={disabled}
          className="hidden"
          onChange={(event) => addFiles(event.target.files)}
        />
      </label>

      {previews.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {previews.map((src, index) => (
            <div key={src} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="pré-visualização" className="h-16 w-full rounded-md object-cover" />
              <button
                type="button"
                onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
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

      {files.length > 0 && (
        <Button size="sm" variant="secondary" onClick={handleUpload} disabled={disabled || upload.isPending}>
          <Upload className="size-4" />
          Enviar {files.length} foto(s)
        </Button>
      )}
    </div>
  );
}
