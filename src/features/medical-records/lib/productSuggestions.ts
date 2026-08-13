import type { TimelineEntry } from "@/shared/types/medicalRecord";

const MAX_PATIENT_SUGGESTIONS = 10;

const MAX_CLINIC_SUGGESTIONS = 10;

const suggestionKey = (name: string) => name.trim().toLocaleLowerCase("pt-BR");

/**
 * Produtos já aplicados no paciente, do mais recente para o mais antigo.
 * Repetição é ignorada sem diferenciar caixa, preservando a grafia mais recente.
 */
export function productSuggestions(
  entries: TimelineEntry[],
  limit = MAX_PATIENT_SUGGESTIONS
): string[] {
  const seen = new Set<string>();
  const suggestions: string[] = [];

  const newestFirst = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  for (const entry of newestFirst) {
    for (const product of entry.applied_products ?? []) {
      const name = product.trim();
      const key = suggestionKey(name);
      if (!name || seen.has(key)) continue;

      seen.add(key);
      suggestions.push(name);
      if (suggestions.length === limit) return suggestions;
    }
  }

  return suggestions;
}

export function mergeProductSuggestions(
  patientProducts: readonly string[],
  clinicProducts: readonly string[],
  clinicLimit = MAX_CLINIC_SUGGESTIONS
): string[] {
  const seen = new Set(patientProducts.map(suggestionKey));
  const merged = [...patientProducts];
  let added = 0;

  for (const product of clinicProducts) {
    if (added === clinicLimit) break;

    const name = product.trim();
    const key = suggestionKey(name);
    if (!name || seen.has(key)) continue;

    seen.add(key);
    merged.push(name);
    added += 1;
  }

  return merged;
}
