"use client";

import { useState } from "react";
import { Loader2, RefreshCw, Upload } from "lucide-react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { cn } from "@/shared/lib/utils";
import { Button, FormAlert } from "@/shared/ui";
import { useConfirmClientImport } from "../hooks/useConfirmClientImport";
import { useReanalyzeClientImport } from "../hooks/useReanalyzeClientImport";
import { isClinicAccessDenial } from "../hooks/useStartClientImport";
import type { ClientImport, ImportField, ImportGender } from "../lib/clientImport";
import {
  assignmentOf,
  assignmentProblem,
  mappingOf,
  sameAssignment,
  type ColumnAssignment,
} from "../lib/importMapping";
import { ImportMappingEditor } from "./ImportMappingEditor";

interface ImportMappingPanelProps {
  clientImport: ClientImport;
  writable: boolean;
}

function blockedReason(pending: boolean, validRows: number): string | null {
  if (pending) return "Reanalise para aplicar as mudanças";
  if (validRows === 0) return "Nenhuma linha válida para importar.";

  return null;
}

function inlineMessage(error: Error | null): string | null {
  return error && !isClinicAccessDenial(error) ? error.message : null;
}

export function ImportMappingPanel({ clientImport, writable }: Readonly<ImportMappingPanelProps>) {
  const hydrated = useHydrated();
  const reanalyze = useReanalyzeClientImport();
  const confirm = useConfirmClientImport();
  const initialAssignment = assignmentOf(clientImport.columns);
  const [assignment, setAssignment] = useState<ColumnAssignment>(initialAssignment);
  const [defaultGender, setDefaultGender] = useState<ImportGender | null>(
    clientImport.default_gender,
  );
  const [attempted, setAttempted] = useState(false);

  const canImport = clientImport.status === "analyzed";
  const pending =
    !sameAssignment(assignment, initialAssignment) ||
    defaultGender !== clientImport.default_gender;
  const busy = reanalyze.isPending || confirm.isPending;
  const validRows = clientImport.totals?.valid ?? 0;
  const problem = attempted ? assignmentProblem(assignment) : null;
  const serverError = inlineMessage(reanalyze.error) ?? inlineMessage(confirm.error);
  const editable = hydrated && writable && !busy;
  const importBlockedReason = canImport ? blockedReason(pending, validRows) : null;

  function clearFeedback() {
    reanalyze.reset();
    confirm.reset();
  }

  function assign(position: number, field: ImportField | null) {
    clearFeedback();
    setAssignment((current) =>
      current.map((assigned, index) => (index === position ? field : assigned)),
    );
  }

  function changeDefaultGender(gender: ImportGender | null) {
    clearFeedback();
    setDefaultGender(gender);
  }

  function submitReanalysis() {
    clearFeedback();
    setAttempted(true);
    if (assignmentProblem(assignment)) return;

    reanalyze.mutate({
      id: clientImport.id,
      mapping: mappingOf(clientImport.columns, assignment),
      defaultGender,
    });
  }

  function submitImport() {
    clearFeedback();
    confirm.mutate(clientImport.id);
  }

  return (
    <section
      aria-label="Associação e gênero padrão"
      className="space-y-4 rounded-lg border border-neutral-200 p-4"
    >
      <ImportMappingEditor
        columns={clientImport.columns}
        assignment={assignment}
        defaultGender={defaultGender}
        disabled={!editable}
        onAssign={assign}
        onDefaultGenderChange={changeDefaultGender}
      />

      {problem && <FormAlert>{problem}</FormAlert>}
      {serverError && <FormAlert>{serverError}</FormAlert>}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {importBlockedReason && (
          <p
            id="import-blocked-reason"
            role="status"
            className={cn(
              "mr-auto text-body-sm",
              pending ? "text-warning-fg" : "text-neutral-600",
            )}
          >
            {importBlockedReason}
          </p>
        )}
        <Button
          type="button"
          variant={canImport && !pending ? "outline" : "default"}
          disabled={!editable}
          aria-busy={reanalyze.isPending}
          onClick={submitReanalysis}
        >
          {reanalyze.isPending ? (
            <Loader2 className="size-4 motion-safe:animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          {reanalyze.isPending ? "Reanalisando..." : "Reanalisar"}
        </Button>
        {canImport && (
          <Button
            type="button"
            disabled={!editable || importBlockedReason !== null}
            aria-busy={confirm.isPending}
            aria-describedby={importBlockedReason ? "import-blocked-reason" : undefined}
            onClick={submitImport}
          >
            {confirm.isPending ? (
              <Loader2 className="size-4 motion-safe:animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}
            {confirm.isPending ? "Importando..." : "Importar"}
          </Button>
        )}
      </div>
    </section>
  );
}
