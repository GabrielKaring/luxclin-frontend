"use client";

import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Plus, X } from "lucide-react";
import { Button, Input, Label, LuxBadge, Textarea } from "@/shared/ui";
import { SKIN_OBSERVATION_OPTIONS, type MedicalRecordSchema } from "../schemas";

interface RecordFieldsProps {
  form: UseFormReturn<MedicalRecordSchema>;
  disabled?: boolean;
}

export function RecordFields({ form, disabled = false }: Readonly<RecordFieldsProps>) {
  const [productInput, setProductInput] = useState("");
  const { register, setValue, watch, formState: { errors } } = form;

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
    const alreadyAdded = products.some(
      (product) => product.localeCompare(value, "pt-BR", { sensitivity: "accent" }) === 0
    );
    if (value && !alreadyAdded) {
      setValue("applied_products", [...products, value]);
    }
    setProductInput("");
  }

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Evolução clínica *</Label>
        <Textarea id="notes" rows={4} disabled={disabled} placeholder="Descreva a evolução da sessão..." {...register("notes")} />
        {errors.notes && <p className="text-xs text-danger-fg">{errors.notes.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Observações de pele</Label>
        <div className="flex flex-wrap gap-1.5">
          {SKIN_OBSERVATION_OPTIONS.map((option) => (
            <button key={option} type="button" disabled={disabled} onClick={() => toggleObservation(option)}>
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
            disabled={disabled}
            placeholder="Digite e pressione Enter"
            onChange={(event) => setProductInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addProduct();
              }
            }}
          />
          <Button type="button" variant="secondary" size="sm" disabled={disabled} onClick={addProduct}>
            <Plus className="size-4" />
          </Button>
        </div>
        {products.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {products.map((product, index) => (
              <span key={product} className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2 py-0.5 text-caption text-accent-800">
                {product}
                {!disabled && (
                  <button type="button" onClick={() => setValue("applied_products", products.filter((_, i) => i !== index))}>
                    <X className="size-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
