import type { ApiErrorBody } from "@/shared/api";

export interface RoleErrors {
  role?: string;
  cells: Readonly<Record<string, string>>;
}

const INDEXED_FIELD = /^permissions\.(\d+)$/;

export function toRoleErrors(
  fields: Readonly<Record<string, string>>,
  sent: readonly string[],
): RoleErrors {
  const cells: Record<string, string> = {};
  let role: string | undefined;

  for (const [field, message] of Object.entries(fields)) {
    const index = INDEXED_FIELD.exec(field)?.[1];
    const key = index === undefined ? undefined : sent[Number(index)];

    if (key) cells[key] = message;
    else role ??= message;
  }

  return { role, cells };
}

export function saveFailureCode(body: unknown): string | undefined {
  return body && typeof body === "object" ? (body as ApiErrorBody).code : undefined;
}

export function saveFailureMessage(body: unknown, roleLabel: string): string {
  if (saveFailureCode(body) === "FORBIDDEN") {
    return "Seu perfil não pode alterar as permissões da equipe.";
  }

  return `Não foi possível salvar as permissões de ${roleLabel}.`;
}
