import type { Professional } from "@/shared/types/professional";

const COMMON_JOB_TITLES = [
  "Dermatologista",
  "Biomédica esteta",
  "Fisioterapeuta dermato",
  "Esteticista",
];

export function jobTitleSuggestions(team: readonly Professional[] | undefined): string[] {
  const byKey = new Map<string, string>();

  for (const title of [...(team ?? []).map((member) => member.job_title), ...COMMON_JOB_TITLES]) {
    const trimmed = title?.trim();
    if (trimmed && !byKey.has(trimmed.toLocaleLowerCase("pt-BR"))) {
      byKey.set(trimmed.toLocaleLowerCase("pt-BR"), trimmed);
    }
  }

  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
