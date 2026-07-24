export interface User {
  id: string;
  name: string;
  email: string;
  clinic_id: string;
  roles: string[];
  is_active: boolean;
  pending_activation: boolean;
  email_verified_at: string | null;
  created_at: string;
}

export type UserRole = "owner" | "admin" | "professional" | "receptionist" | "client";

// Papéis de usuário de equipe, geridos na administração — não inclui o cliente do portal.
export type StaffRole = Exclude<UserRole, "client">;

// Papéis que a administração consegue atribuir num formulário de criação.
// `owner` fica de fora: só um owner promove outro owner, e isso é editar um
// usuário existente, nunca criar.
export type AssignableRole = Exclude<StaffRole, "owner">;

const STAFF_ROLES: StaffRole[] = ["owner", "admin", "professional", "receptionist"];

/**
 * Reduz o papel atual de um usuário ao papel de equipe equivalente, caindo no
 * padrão quando o valor não é reconhecido. Preserva `owner`: reenviar o papel
 * real numa atualização evita que desativar um owner o rebaixe (o `PUT` exige
 * `role`).
 */
export function toStaffRole(role: string | undefined): StaffRole {
  return STAFF_ROLES.includes(role as StaffRole) ? (role as StaffRole) : "professional";
}

/** Verdadeiro quando o usuário é proprietário da clínica. */
export function isOwner(roles: string[] | undefined): boolean {
  return (roles ?? []).includes("owner");
}

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: "Proprietário",
  admin: "Administrador",
  professional: "Profissional",
  receptionist: "Recepcionista",
  client: "Cliente",
};

// Papéis com acesso à administração da clínica — o backend protege as mesmas
// rotas com `role:admin|owner`.
export const PRIVILEGED_ROLES: UserRole[] = ["admin", "owner"];

/** Verdadeiro quando algum dos papéis do usuário dá acesso à administração. */
export function hasPrivilegedRole(roles: string[] | undefined): boolean {
  return (roles ?? []).some((role) => PRIVILEGED_ROLES.includes(role as UserRole));
}
