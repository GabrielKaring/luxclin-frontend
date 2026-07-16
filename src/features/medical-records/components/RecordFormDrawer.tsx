"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Info, Lock, Plus, Save, X } from "lucide-react";
import {
  Button,
  Input,
  Label,
  LuxBadge,
  LuxDrawer,
  Textarea,
} from "@/shared/ui";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import {
  medicalRecordSchema,
  SKIN_OBSERVATION_OPTIONS,
  type MedicalRecordSchema,
} from "../schemas";
import { useCreateRecord, useFinalizeRecord } from "../hooks/useMedicalRecords";
import { PhotoUploader } from "./PhotoUploader";
import { AddendumSection } from "./AddendumSection";

interface RecordFormDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentId: string;
  /** Entrada da timeline do atendimento atual, quando o prontuário já existe. */
  existingRecord?: TimelineEntry;
}

export function RecordFormDrawer({ open, onOpenChange, appointmentId, existingRecord }: RecordFormDrawerProps) {
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [productInput, setProductInput] = useState("");

  // A timeline é a fonte de verdade (invalidada a cada mutação): garante que
  // reabrir o drawer — ou recarregar a página — reflita rascunho/finalizado
  // reais, sem permitir um segundo registro para o mesmo atendimento.
  const recordId = existingRecord?.id ?? createdId;
  const finalized = existingRecord?.status === "finalized";

  // Sem endpoint de atualização de rascunho no backend: uma vez criado, os
  // campos de texto ficam bloqueados para não perder edições silenciosamente.
  // O caminho para complementar é finalizar e adicionar um adendo (CA05).
  const savedDraft = Boolean(recordId) && !finalized;
  const locked = finalized || savedDraft;

  const createRecord = useCreateRecord(appointmentId);
  const finalizeRecord = useFinalizeRecord();

  const { register, handleSubmit, setValue, watch, reset, formState: { errors } } = useForm<MedicalRecordSchema>({
    resolver: zodResolver(medicalRecordSchema),
    defaultValues: {
      notes: "",
      skin_observations: [],
      applied_products: [],
    },
  });

  // Prontuário criado em outra sessão/reload: exibe o resumo das notas nos
  // campos (bloqueados). Se foi criado agora (createdId), o form já tem os
  // valores completos digitados — não sobrescreve.
  useEffect(() => {
    if (existingRecord && !createdId) {
      reset({
        notes: existingRecord.notes_summary ?? "",
        skin_observations: [],
        applied_products: [],
      });
    }
  }, [existingRecord, createdId, reset]);

  const observations = watch("skin_observations");
  const products = watch("applied_products");

  function toggleObservation(option: string) {
    const next = observations.includes(option)
      ? observations.filter((item) => item !== option)
      : [...observations, option];
    setValue("skin_observations", next);
  }

  function addProduct() {
    const value = productInput.trim();
    if (value && !products.includes(value)) {
      setValue("applied_products", [...products, value]);
    }
    setProductInput("");
  }

  function onSave(data: MedicalRecordSchema) {
    createRecord.mutate(data, { onSuccess: (created) => setCreatedId(created.id) });
  }

  return (
    <LuxDrawer
      open={open}
      onOpenChange={onOpenChange}
      title="Prontuário da sessão"
      subtitle="Registre a evolução clínica do atendimento"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Fechar</Button>
          {!recordId && !finalized && (
            <Button onClick={handleSubmit(onSave)} disabled={createRecord.isPending}>
              <Save className="size-4" /> Salvar prontuário
            </Button>
          )}
          {recordId && !finalized && (
            <Button
              onClick={() => finalizeRecord.mutate(recordId, { onSuccess: () => onOpenChange(false) })}
              disabled={finalizeRecord.isPending}
            >
              <CheckCircle2 className="size-4" /> Finalizar
            </Button>
          )}
        </>
      }
    >
      {finalized && (
        <div className="flex items-center gap-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2">
          <Lock className="size-4 text-neutral-500" />
          <span className="text-caption text-neutral-600">Prontuário finalizado — somente leitura.</span>
        </div>
      )}

      {savedDraft && (
        <div className="flex items-start gap-2 rounded-md border border-info-border bg-info-bg px-3 py-2">
          <Info className="size-4 shrink-0 text-info-fg" />
          <span className="text-caption text-info-fg">
            Rascunho salvo. Os campos ficam bloqueados; você ainda pode anexar fotos. Para
            complementar o texto, finalize e adicione um adendo.
          </span>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Evolução clínica *</Label>
        <Textarea id="notes" rows={4} disabled={locked} placeholder="Descreva a evolução da sessão..." {...register("notes")} />
        {errors.notes && <p className="text-xs text-danger-fg">{errors.notes.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Observações de pele</Label>
        <div className="flex flex-wrap gap-1.5">
          {SKIN_OBSERVATION_OPTIONS.map((option) => (
            <button key={option} type="button" disabled={locked} onClick={() => toggleObservation(option)}>
              <LuxBadge variant={observations.includes(option) ? "primary" : "neutral"}>{option}</LuxBadge>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="product">Produtos aplicados</Label>
        <div className="flex gap-2">
          <Input
            id="product"
            value={productInput}
            disabled={locked}
            placeholder="Digite e pressione Enter"
            onChange={(event) => setProductInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addProduct();
              }
            }}
          />
          <Button type="button" variant="secondary" size="sm" disabled={locked} onClick={addProduct}>
            <Plus className="size-4" />
          </Button>
        </div>
        {products.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {products.map((product, index) => (
              <span key={product} className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2 py-0.5 text-caption text-accent-800">
                {product}
                {!locked && (
                  <button type="button" onClick={() => setValue("applied_products", products.filter((_, i) => i !== index))}>
                    <X className="size-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      {recordId && (
        <div className="flex flex-col gap-4 border-t border-neutral-100 pt-4">
          <PhotoUploader appointmentId={appointmentId} recordId={recordId} type="before" disabled={finalized} />
          <PhotoUploader appointmentId={appointmentId} recordId={recordId} type="after" disabled={finalized} />
        </div>
      )}

      {finalized && recordId && (
        <AddendumSection recordId={recordId} addenda={[]} />
      )}
    </LuxDrawer>
  );
}
