"use client";

import { useState } from "react";
import { NotebookPen, Pencil, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  LuxConfirmDialog,
  LuxEmptyState,
  LuxListSkeleton,
  LuxLoadFailed,
  LuxRetryButton,
} from "@/shared/ui";
import { formatDateTimeIn } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCan } from "@/shared/providers/permissions-provider";
import type { ClientNote } from "@/shared/types/client-note";
import { useClientNotes, useDeleteClientNote, useSaveClientNote } from "../hooks/useClientNotes";
import { ClinicalNoteForm } from "./ClinicalNoteForm";

export function ClinicalNotesTab({ patientId }: Readonly<{ patientId: string }>) {
  const timeZone = useClinicTimezone();
  const canCreate = useCan("medical-records.create");
  const canUpdate = useCan("medical-records.update");
  const { data, isPending, isError, isFetching, refetch } = useClientNotes(patientId);
  const save = useSaveClientNote(patientId);
  const remove = useDeleteClientNote(patientId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClientNote | null>(null);

  function saveNote(content: string, id?: string) {
    return save.mutateAsync({ id, content }).then(
      () => true,
      () => false,
    );
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    const deleted = await remove.mutateAsync(deleteTarget.id).then(
      () => true,
      () => false,
    );
    if (deleted) setDeleteTarget(null);
  }

  return (
    <div className="flex flex-col gap-5">
      {canCreate && (
        <Card className="p-5">
          <h3 className="mb-3 text-h3">Nova anotação</h3>
          <ClinicalNoteForm
            id="new-clinical-note"
            submitLabel="Adicionar anotação"
            pending={save.isPending && !editingId}
            onSubmit={(content) => saveNote(content)}
          />
        </Card>
      )}

      {isPending && <LuxListSkeleton label="Carregando as anotações clínicas" rows={3} />}

      {!isPending && isError && (
        <LuxLoadFailed
          title="Não foi possível carregar as anotações clínicas"
          action={<LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />}
        />
      )}

      {data?.length === 0 && (
        <LuxEmptyState
          icon={<NotebookPen className="size-6" />}
          title="Nenhuma anotação clínica"
          message="Use as anotações para o que vale para o paciente fora de uma sessão específica."
        />
      )}

      {data && data.length > 0 && (
        <ul className="flex flex-col gap-3">
          {data.map((note) => (
            <li key={note.id}>
              <Card className="p-4">
                <div className="mb-2 flex flex-wrap items-center gap-x-2 text-body-sm text-neutral-600">
                  <span className="font-medium text-neutral-800">
                    {note.author?.name ?? "Autor removido"}
                  </span>
                  <span className="lux-num">{formatDateTimeIn(note.created_at, timeZone)}</span>
                  {note.updated_at !== note.created_at && <span>· editada</span>}
                  {canUpdate && note.can_edit && editingId !== note.id && (
                    <div className="ml-auto flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Editar anotação"
                        onClick={() => setEditingId(note.id)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Excluir anotação"
                        className="text-danger-fg hover:text-danger-fg"
                        onClick={() => setDeleteTarget(note)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  )}
                </div>

                {editingId === note.id ? (
                  <ClinicalNoteForm
                    id={`clinical-note-${note.id}`}
                    initialContent={note.content}
                    submitLabel="Salvar"
                    pending={save.isPending}
                    onSubmit={async (content) => {
                      const saved = await saveNote(content, note.id);
                      if (saved) setEditingId(null);
                      return saved;
                    }}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <p className="whitespace-pre-line text-body-sm text-neutral-800">{note.content}</p>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <LuxConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir anotação"
        description={<p>A anotação sai do prontuário do paciente. Esta ação não pode ser desfeita.</p>}
        confirmLabel="Excluir"
        pendingLabel="Excluindo..."
        destructive
        pending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
