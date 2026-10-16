export type AccessDenialCode =
  | "TRIAL_EXPIRED"
  | "SUBSCRIPTION_INACTIVE"
  | "CLINIC_ACCESS_BLOCKED"
  | "PLAN_UPGRADE_REQUIRED";

const DENIAL_MESSAGES: Record<AccessDenialCode, string> = {
  TRIAL_EXPIRED: "O teste gratuito terminou e a clínica está em somente leitura.",
  SUBSCRIPTION_INACTIVE: "A assinatura não está ativa e a clínica está em somente leitura.",
  CLINIC_ACCESS_BLOCKED: "O acesso da clínica está bloqueado.",
  PLAN_UPGRADE_REQUIRED: "Este recurso não faz parte do plano atual da clínica.",
};

export function accessDenialCode(code: unknown): AccessDenialCode | undefined {
  return typeof code === "string" && Object.hasOwn(DENIAL_MESSAGES, code)
    ? (code as AccessDenialCode)
    : undefined;
}

export function accessDenialMessage(code: AccessDenialCode): string {
  return DENIAL_MESSAGES[code];
}
