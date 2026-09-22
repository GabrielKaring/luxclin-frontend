"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, Label, Textarea } from "@/shared/ui";
import { clientNoteSchema, type ClientNoteSchema } from "../schemas";

interface ClinicalNoteFormProps {
  id: string;
  initialContent?: string;
  submitLabel: string;
  pending: boolean;
  onSubmit: (content: string) => Promise<boolean>;
  onCancel?: () => void;
}

export function ClinicalNoteForm({
  id,
  initialContent = "",
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: Readonly<ClinicalNoteFormProps>) {
  const hydrated = useHydrated();
  const form = useForm<ClientNoteSchema>({
    resolver: zodResolver(clientNoteSchema),
    defaultValues: { content: initialContent },
  });

  async function submit({ content }: ClientNoteSchema) {
    const saved = await onSubmit(content);
    if (saved && !onCancel) form.reset({ content: "" });
  }

  const error = form.formState.errors.content?.message;

  return (
    <form method="post" noValidate onSubmit={form.handleSubmit(submit)} className="space-y-2">
      <Label htmlFor={id} className="sr-only">
        Anotação clínica
      </Label>
      <Textarea
        id={id}
        rows={3}
        placeholder="Registre uma observação sobre o paciente"
        {...form.register("content")}
      />
      {error && <p className="text-body-sm text-danger-fg">{error}</p>}
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel} disabled={pending}>
            Cancelar
          </Button>
        )}
        <Button type="submit" size="sm" disabled={!hydrated || pending}>
          {pending ? "Salvando..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
