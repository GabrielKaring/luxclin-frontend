import type { TimelineEntry } from "@/shared/types/medicalRecord";

const MAX_SUGGESTIONS = 10;

/**
 * Produtos já aplicados no paciente, do mais recente para o mais antigo.
 * Repetição é ignorada sem diferenciar caixa, preservando a grafia mais recente.
 */
export function productSuggestions(entries: TimelineEntry[], limit = MAX_SUGGESTIONS): string[] {
  const seen = new Set<string>();
  const suggestions: string[] = [];

  const newestFirst = [...entries].sort((a, b) => b.date.localeCompare(a.date));

  for (const entry of newestFirst) {
    for (const product of entry.applied_products ?? []) {
      const name = product.trim();
      const key = name.toLocaleLowerCase("pt-BR");
      if (!name || seen.has(key)) continue;

      seen.add(key);
      suggestions.push(name);
      if (suggestions.length === limit) return suggestions;
    }
  }

  return suggestions;
}
