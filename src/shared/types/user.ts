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

// Papéis que a administração consegue atribuir num formulário. `owner` fica de
// fora: o backend recusa atribuí-lo, então ele nunca é uma opção de seleção.
export type AssignableRole = Exclude<StaffRole, "owner">;

const ASSIGNABLE_ROLES: AssignableRole[] = ["admin", "professional", "receptionist"];

/**
 * Reduz o papel atual de um usuário ao papel equivalente selecionável no
 * formulário, caindo no padrão quando ele não é atribuível.
 */
export function toAssignableRole(role: string | undefined): AssignableRole {
  return ASSIGNABLE_ROLES.includes(role as AssignableRole)
    ? (role as AssignableRole)
    : "professional";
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
