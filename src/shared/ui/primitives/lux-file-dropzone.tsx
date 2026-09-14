"use client";

import { useId } from "react";
import { ImagePlus } from "lucide-react";
import { cn } from "@/shared/lib/utils";

interface LuxFileDropzoneProps {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  label?: string;
  className?: string;
}

/**
 * Dropzone de arquivos: aceita clique, teclado e drag-and-drop.
 * O input fica visualmente escondido (sr-only) mas focável, para que a
 * seleção funcione por teclado; o anel de foco aparece no contêiner
 * via focus-within.
 */
export function LuxFileDropzone({
  onFiles,
  accept,
  multiple,
  disabled,
  icon,
  label = "Arraste arquivos ou clique para selecionar",
  className,
}: Readonly<LuxFileDropzoneProps>) {
  const inputId = useId();

  return (
    <label
      htmlFor={inputId}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        if (!disabled) onFiles(Array.from(event.dataTransfer.files));
      }}
      className={cn(
        "flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-neutral-200 px-4 py-6 text-center",
        disabled
          ? "cursor-not-allowed opacity-50"
          : "cursor-pointer hover:border-primary-400 focus-within:border-primary-400 focus-within:ring-2 focus-within:ring-primary-400/40",
        className,
      )}
    >
      {icon ?? <ImagePlus className="size-5 text-neutral-400" />}
      <span className="text-caption text-neutral-600">{label}</span>
      <input
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(event) => {
          // Materializa o FileList (vivo) antes do reset, que o esvaziaria.
          if (event.target.files) onFiles(Array.from(event.target.files));
          event.target.value = "";
        }}
      />
    </label>
  );
}
