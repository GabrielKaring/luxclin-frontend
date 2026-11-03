"use client";

import { useState } from "react";
import { Download, FileUp, Loader2, X } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, FormAlert, LuxFileDropzone } from "@/shared/ui";
import { useImportTemplate } from "../hooks/useImportTemplate";
import { isClinicAccessDenial, useStartClientImport } from "../hooks/useStartClientImport";

const STEPS = [
  "Baixe o modelo e preencha uma linha por paciente. Apague as linhas de exemplo antes de enviar.",
  "Envie o arquivo .csv com até 2.000 linhas e até 2 MB.",
  "Confira a prévia, ajuste as colunas se precisar e confirme a importação.",
];

interface ImportUploadFormProps {
  writable: boolean;
  onSent: () => void;
  onCancel?: () => void;
}

export function ImportUploadForm({ writable, onSent, onCancel }: Readonly<ImportUploadFormProps>) {
  const hydrated = useHydrated();
  const template = useImportTemplate();
  const start = useStartClientImport();
  const [file, setFile] = useState<File | null>(null);

  const inlineError =
    start.error && !isClinicAccessDenial(start.error) ? start.error.message : null;
  const canSend = hydrated && writable && file !== null && !start.isPending;

  function pick(files: File[]) {
    const [picked] = files;
    if (!picked) return;

    start.reset();
    setFile(picked);
  }

  function send() {
    if (!file) return;

    start.mutate(file, {
      onSuccess: () => {
        setFile(null);
        onSent();
      },
    });
  }

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-body-sm text-neutral-700">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <Button
        type="button"
        variant="outline"
        disabled={!hydrated || template.isPending}
        aria-busy={template.isPending}
        onClick={() => template.mutate()}
      >
        {template.isPending ? (
          <Loader2 className="size-4 motion-safe:animate-spin" />
        ) : (
          <Download className="size-4" />
        )}
        {template.isPending ? "Baixando modelo..." : "Baixar modelo"}
      </Button>

      {file ? (
        <div className="flex items-center gap-2 rounded-md border border-neutral-200 px-3 py-2">
          <FileUp aria-hidden className="size-4 shrink-0 text-neutral-400" />
          <span className="min-w-0 flex-1 truncate text-body-sm text-neutral-800">{file.name}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Remover arquivo selecionado"
            disabled={start.isPending}
            onClick={() => {
              start.reset();
              setFile(null);
            }}
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <LuxFileDropzone
          accept=".csv,text/csv"
          disabled={!hydrated || !writable}
          icon={<FileUp aria-hidden className="size-6 text-neutral-400" />}
          label="Arraste a planilha ou clique para selecionar (.csv, até 2 MB)"
          onFiles={pick}
        />
      )}

      {inlineError && <FormAlert>{inlineError}</FormAlert>}

      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" disabled={start.isPending} onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button
          type="button"
          disabled={!canSend}
          aria-busy={start.isPending}
          onClick={send}
        >
          {start.isPending ? "Enviando..." : "Enviar arquivo"}
        </Button>
      </div>
    </div>
  );
}
