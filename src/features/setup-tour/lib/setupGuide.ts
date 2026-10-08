import { PayloadError } from "@/shared/lib/http-error";

export type SetupStepKey = "clinic" | "team" | "rooms" | "procedures" | "patients" | "appointments";

export interface SetupGuideStep {
  key: SetupStepKey;
  completed: boolean;
}

export interface SetupGuide {
  completed_at: string | null;
  steps: SetupGuideStep[];
}

export interface StepProgress {
  completed: boolean;
  next: boolean;
}

const SETUP_STEP_KEYS = new Set<string>(["clinic", "team", "rooms", "procedures", "patients", "appointments"]);

class SetupGuidePayloadError extends PayloadError {
  constructor(field: string) {
    super(`Não foi possível ler ${field} no progresso da clínica.`);
    this.name = "SetupGuidePayloadError";
  }
}

function record(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new SetupGuidePayloadError(field);
  }

  return value as Record<string, unknown>;
}

function isSetupStepKey(key: unknown): key is SetupStepKey {
  return typeof key === "string" && SETUP_STEP_KEYS.has(key);
}

function normalizeStep(step: unknown): SetupGuideStep | null {
  const data = record(step, "um passo");

  if (!isSetupStepKey(data.key)) return null;
  if (typeof data.completed !== "boolean") throw new SetupGuidePayloadError(`o estado do passo "${data.key}"`);

  return { key: data.key, completed: data.completed };
}

export function normalizeSetupGuide(data: unknown): SetupGuide {
  const payload = record(data, "o progresso");
  const completedAt = payload.completed_at;

  if (completedAt !== null && (typeof completedAt !== "string" || completedAt === "")) {
    throw new SetupGuidePayloadError("a data de conclusão");
  }
  if (!Array.isArray(payload.steps)) throw new SetupGuidePayloadError("os passos");

  return {
    completed_at: completedAt,
    steps: payload.steps.map((step) => normalizeStep(step)).filter((step): step is SetupGuideStep => step !== null),
  };
}

export function stepProgress(
  guide: SetupGuide,
  key: SetupStepKey,
  tourKeys: readonly SetupStepKey[],
): StepProgress | undefined {
  const completedOf = (candidate: SetupStepKey) => guide.steps.find((step) => step.key === candidate)?.completed;
  const completed = completedOf(key);
  if (completed === undefined) return undefined;

  const next = tourKeys.find((candidate) => completedOf(candidate) === false);

  return { completed, next: next === key };
}
