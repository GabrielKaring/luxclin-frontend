"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button, LuxDrawer } from "@/shared/ui";
import type { Professional, ProfessionalAbsence } from "@/shared/types/professional";
import { useSaveAbsence } from "../hooks/useProfessionalAbsences";
import { ABSENCE_FORM_ID, AbsenceForm } from "./AbsenceForm";
import { AbsenceList } from "./AbsenceList";

type Mode = { kind: "list" } | { kind: "form"; absence?: ProfessionalAbsence };

interface AbsencesDrawerProps {
  professional: Professional;
  onClose: () => void;
}

export function AbsencesDrawer({ professional, onClose }: Readonly<AbsencesDrawerProps>) {
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const save = useSaveAbsence(professional.id);
  const backToList = () => setMode({ kind: "list" });

  if (mode.kind === "form") {
    const editing = !!mode.absence;

    return (
      <LuxDrawer
        open
        onOpenChange={(open) => !open && !save.isPending && onClose()}
        title={editing ? "Editar ausência" : "Registrar ausência"}
        subtitle={professional.name}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={backToList} disabled={save.isPending}>
              Voltar
            </Button>
            <Button type="submit" form={ABSENCE_FORM_ID} disabled={save.isPending}>
              {save.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </>
        }
      >
        <AbsenceForm
          key={mode.absence?.id ?? "new"}
          professionalId={professional.id}
          absence={mode.absence}
          onSubmit={(data) => save.mutateAsync({ absenceId: mode.absence?.id, data })}
          onSaved={backToList}
        />
      </LuxDrawer>
    );
  }

  return (
    <LuxDrawer
      open
      onOpenChange={(open) => !open && onClose()}
      title="Ausências"
      subtitle={`${professional.name} não recebe agendamentos nos períodos listados.`}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>
            Fechar
          </Button>
          <Button type="button" onClick={() => setMode({ kind: "form" })}>
            <Plus />
            Registrar ausência
          </Button>
        </>
      }
    >
      <AbsenceList
        professionalId={professional.id}
        onEdit={(absence) => setMode({ kind: "form", absence })}
      />
    </LuxDrawer>
  );
}
