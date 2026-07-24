export type Role =
  | "owner"
  | "admin"
  | "professional"
  | "receptionist"
  | "client";

export const ACCESS_PREFIX = "e2e.";
export const REFRESH_PREFIX = "e2e.refresh.";

export const ROLES: readonly Role[] = [
  "owner",
  "admin",
  "professional",
  "receptionist",
  "client",
];

// Perfil retornado por GET /api/v1/me, por papel.
export const USERS: Record<Role, { name: string; email: string; roles: Role[] }> = {
  owner: { name: "Owner E2E", email: "owner@luxclin.dev", roles: ["owner"] },
  admin: { name: "Admin E2E", email: "admin@luxclin.dev", roles: ["admin"] },
  professional: {
    name: "Profissional E2E",
    email: "profissional@luxclin.dev",
    roles: ["professional"],
  },
  receptionist: {
    name: "Recepção E2E",
    email: "recepcao@luxclin.dev",
    roles: ["receptionist"],
  },
  client: { name: "Cliente E2E", email: "cliente@luxclin.dev", roles: ["client"] },
};

// Credenciais aceitas no login (espelham o TestUsersSeeder do backend).
export const LOGIN_CREDENTIALS: Record<string, Role> = {
  "owner@luxclin.dev": "owner",
  "admin@luxclin.dev": "admin",
  "profissional@luxclin.dev": "professional",
  "recepcao@luxclin.dev": "receptionist",
  "cliente@luxclin.dev": "client",
};

export const SEED_PASSWORD = "password";

export function accessTokenFor(role: Role): string {
  return `${ACCESS_PREFIX}${role}`;
}

export function refreshTokenFor(role: Role): string {
  return `${REFRESH_PREFIX}${role}`;
}

function parseRole(value: string | undefined, prefix: string): Role | null {
  if (!value || !value.startsWith(prefix)) return null;
  const role = value.slice(prefix.length) as Role;
  return ROLES.includes(role) ? role : null;
}

// Extrai o papel de um header Authorization: "Bearer e2e.<role>".
export function roleFromAuthHeader(header: string | undefined): Role | null {
  if (!header) return null;
  const token = header.replace(/^Bearer\s+/i, "");
  return parseRole(token, ACCESS_PREFIX);
}

export function roleFromRefreshToken(token: string | undefined): Role | null {
  return parseRole(token, REFRESH_PREFIX);
}
