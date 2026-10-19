import { z } from "zod";

export const CANCELLATION_REASON_LABELS = {
  too_expensive: "O preço está alto para a clínica",
  missing_features: "Faltam recursos de que a clínica precisa",
  not_using: "A clínica não está usando o sistema",
  switching_provider: "Vamos trocar por outro sistema",
  closing_business: "A clínica vai encerrar as atividades",
  other: "Outro motivo",
} as const;

export type CancellationReason = keyof typeof CANCELLATION_REASON_LABELS;

const CANCELLATION_REASONS = Object.keys(CANCELLATION_REASON_LABELS) as [
  CancellationReason,
  ...CancellationReason[],
];

export const cancelSubscriptionSchema = z.object({
  reason: z.enum(CANCELLATION_REASONS, {
    errorMap: () => ({ message: "Escolha o motivo do cancelamento." }),
  }),
  comment: z
    .string()
    .trim()
    .max(1000, "O comentário deve ter no máximo 1000 caracteres.")
    .optional(),
});

export type CancelSubscriptionValues = z.infer<typeof cancelSubscriptionSchema>;
