"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileUp, X } from "lucide-react";
import { toast } from "sonner";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, Input, Label, LuxFileDropzone, NativeSelect } from "@/shared/ui";
import { clientDocumentSchema, DOCUMENT_CATEGORIES, type ClientDocumentSchema } from "../schemas";
import { useUploadClientDocument } from "../hooks/useClientDocuments";
import { compressImage } from "../lib/compressImage";
import { UnreadableImageError } from "../lib/errors";

const ACCEPTED = ["application/pdf", "image/jpeg", "image/png"];
const MAX_BYTES = 7812 * 1024;

function isOversizedPhoto(file: File): boolean {
  return file.type.startsWith("image/") && file.size > MAX_BYTES;
}

function warnPreparationFailure(error: unknown) {
  if (error instanceof UnreadableImageError) {
    toast.warning(error.message);
    return;
  }
  toast.error("Não foi possível preparar a foto. Tente de novo.");
}

export function DocumentUploadForm({ patientId }: Readonly<{ patientId: string }>) {
  const hydrated = useHydrated();
  const upload = useUploadClientDocument(patientId);
  const [file, setFile] = useState<File | null>(null);
  const [preparing, setPreparing] = useState(false);
  const latestPick = useRef(0);

  const form = useForm<ClientDocumentSchema>({
    resolver: zodResolver(clientDocumentSchema),
    defaultValues: { category: "consent", name: "" },
  });

  async function pick(files: File[]) {
    const [picked] = files;
    if (!picked) return;

    const pickId = ++latestPick.current;
    setPreparing(false);

    if (!ACCEPTED.includes(picked.type)) {
      toast.warning("Envie um PDF, JPEG ou PNG.");
      return;
    }

    let candidate = picked;
    if (isOversizedPhoto(picked)) {
      setPreparing(true);
      const prepared = await compressImage(picked).then(
        (file) => ({ file }),
        (error: unknown) => ({ error }),
      );
      if (pickId !== latestPick.current) return;
      setPreparing(false);
      if ("error" in prepared) {
        warnPreparationFailure(prepared.error);
        return;
      }
      candidate = prepared.file;
    }

    if (candidate.size > MAX_BYTES) {
      toast.warning("O arquivo passa de 8 MB.");
      return;
    }

    setFile(candidate);
  }

  async function submit(values: ClientDocumentSchema) {
    if (!file) return;

    const sent = await upload
      .mutateAsync({ file, category: values.category, name: values.name?.trim() || undefined })
      .then(
        () => true,
        () => false,
      );
    if (!sent) return;

    setFile(null);
    form.reset({ category: values.category, name: "" });
  }

  const nameError = form.formState.errors.name?.message;

  return (
    <form method="post" noValidate onSubmit={form.handleSubmit(submit)} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="document-category">Categoria *</Label>
          <NativeSelect id="document-category" {...form.register("category")}>
            {DOCUMENT_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1">
          <Label htmlFor="document-name">Nome</Label>
          <Input id="document-name" placeholder="Usa o nome do arquivo se vazio" {...form.register("name")} />
          {nameError && <p className="text-body-sm text-danger-fg">{nameError}</p>}
        </div>
      </div>

      {file ? (
        <div className="flex items-center gap-2 rounded-md border border-neutral-200 px-3 py-2">
          <FileUp className="size-4 shrink-0 text-neutral-400" />
          <span className="min-w-0 flex-1 truncate text-body-sm text-neutral-800">{file.name}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Remover arquivo selecionado"
            disabled={upload.isPending}
            onClick={() => setFile(null)}
          >
            <X className="size-4" />
          </Button>
        </div>
      ) : (
        <LuxFileDropzone
          accept={ACCEPTED.join(",")}
          disabled={!hydrated}
          icon={<FileUp className="size-6" />}
          label="Arraste o arquivo ou clique para selecionar (PDF, JPEG ou PNG, até 8 MB)"
          onFiles={(files) => void pick(files)}
        />
      )}

      {preparing && !file && (
        <output className="block text-caption">
          Preparando a foto…
        </output>
      )}

      <div className="flex justify-end">
        <Button type="submit" disabled={!hydrated || !file || upload.isPending}>
          {upload.isPending ? "Enviando..." : "Enviar documento"}
        </Button>
      </div>
    </form>
  );
}
