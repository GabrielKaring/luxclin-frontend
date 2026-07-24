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

// ---------------------------------------------------------------------------
// Domínio de agendamento (dados canônicos para o E2E da agenda).
// IDs em formato UUID porque o payload de criação valida `*_id` como uuid (Zod).
// ---------------------------------------------------------------------------

export const IDS = {
  client: "11111111-1111-4111-8111-111111111111",
  procedure: "22222222-2222-4222-8222-222222222222",
  professional: "33333333-3333-4333-8333-333333333333",
  room: "44444444-4444-4444-8444-444444444444",
  appointment: "55555555-5555-4555-8555-555555555555",
} as const;

export const CLIENTS = [
  {
    id: IDS.client,
    full_name: "Paciente E2E",
    cpf: "000.000.000-00",
    phone: "(48) 90000-0000",
    email: "paciente@luxclin.dev",
    birth_date: null,
    age: null,
    gender: null,
    notes: null,
    guardian_name: null,
    guardian_cpf: null,
    is_active: true,
    created_at: "2026-08-01T12:00:00",
    updated_at: "2026-08-01T12:00:00",
  },
];

export const PROCEDURES = [
  { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60, price: 150 },
];

export const PROFESSIONALS = [{ id: IDS.professional, name: "Dra. E2E" }];

export const ROOMS = [{ id: IDS.room, name: "Sala 1", description: "Sala de procedimentos" }];

// Slots ISO 8601 livres devolvidos por /appointments/availability.
export const AVAILABILITY = [
  "2026-08-03T09:00:00",
  "2026-08-03T10:00:00",
  "2026-08-03T11:00:00",
];

// Agendamento existente para a grade da agenda (formato ApiAppointment).
export const APPOINTMENTS = [
  {
    id: IDS.appointment,
    status: "confirmed",
    starts_at: "2026-08-03T09:00:00",
    ends_at: "2026-08-03T10:00:00",
    notes: null,
    client_id: IDS.client,
    professional_id: IDS.professional,
    procedure_id: IDS.procedure,
    room_id: IDS.room,
    equipment_id: null,
    client: { id: IDS.client, name: "Paciente E2E" },
    professional: { id: IDS.professional, name: "Dra. E2E" },
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    room: { id: IDS.room, name: "Sala 1" },
    created_at: "2026-08-01T12:00:00",
  },
];
