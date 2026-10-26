"use client";

import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button, Label, LuxBadge, LuxSuggestInput, Textarea } from "@/shared/ui";
import {
  MAX_LIST_ITEM_LENGTH,
  NOTES_MAX_LENGTH,
  SKIN_OBSERVATION_OPTIONS,
  type SaveRecordSchema,
} from "../schemas";

interface RecordFieldsProps {
  form: UseFormReturn<SaveRecordSchema>;
  disabled?: boolean;
  suggestedProducts?: readonly string[];
}

export function RecordFields({
  form,
  disabled = false,
  suggestedProducts = [],
}: Readonly<RecordFieldsProps>) {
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
    if (!value) {
      setProductInput("");
      return;
    }
    if (value.length > MAX_LIST_ITEM_LENGTH) {
      toast.error(`O nome do produto deve ter no máximo ${MAX_LIST_ITEM_LENGTH} caracteres.`);
      return;
    }

    const alreadyAdded = products.some(
      (product) => product.localeCompare(value, "pt-BR", { sensitivity: "accent" }) === 0
    );
    if (!alreadyAdded) {
      setValue("applied_products", [...products, value]);
    }
    setProductInput("");
  }

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="notes">Evolução clínica</Label>
        <Textarea
          id="notes"
          rows={4}
          maxLength={NOTES_MAX_LENGTH}
          disabled={disabled}
          placeholder="Descreva a evolução da sessão..."
          aria-invalid={errors.notes ? true : undefined}
          aria-describedby={errors.notes ? "notes-error" : undefined}
          {...register("notes")}
        />
        {errors.notes && (
          <p id="notes-error" role="alert" className="text-body-sm text-danger-fg">
            {errors.notes.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Observações de pele</Label>
        <div className="flex flex-wrap gap-1.5">
          {SKIN_OBSERVATION_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={observations.includes(option)}
              className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
              disabled={disabled}
              onClick={() => toggleObservation(option)}
            >
              <LuxBadge variant={observations.includes(option) ? "primary" : "neutral"}>{option}</LuxBadge>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="product">Produtos aplicados</Label>
        <div className="flex gap-2">
          <LuxSuggestInput
            id="product"
            value={productInput}
            disabled={disabled}
            suggestions={suggestedProducts}
            placeholder="Digite e pressione Enter"
            onValueChange={setProductInput}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addProduct();
              }
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            aria-label="Adicionar produto"
            disabled={disabled}
            onClick={addProduct}
          >
            <Plus className="size-4" />
          </Button>
        </div>
        {products.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {products.map((product, index) => (
              <span key={product} className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2 py-0.5 text-caption text-accent-800">
                {product}
                {!disabled && (
                  <button
                    type="button"
                    className="inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11"
                    aria-label={`Remover ${product}`}
                    onClick={() => setValue("applied_products", products.filter((_, i) => i !== index))}
                  >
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
