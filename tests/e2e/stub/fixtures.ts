import type { Professional } from "@/shared/types/professional";

export type Role =
  | "owner"
  | "admin"
  | "professional"
  | "receptionist"
  | "client";

export const ACCESS_PREFIX = "e2e.";
export const REFRESH_PREFIX = "e2e.refresh.";

export type Fault =
  | "appointments-in-review"
  | "me-forbidden"
  | "me-in-team"
  | "me-nameless"
  | "me-professional-and-admin"
  | "me-unavailable"
  | "me-without-clinic"
  | "me-without-permissions"
  | "clinic-without-commission"
  | "clinic-timezone-null"
  | "clinic-timezone-unknown"
  | "clinic-timezone-equivalent"
  | "onboarding-pending"
  | "professionals-empty"
  | "professionals-roster"
  | "close-rejected"
  | "close-unavailable"
  | "close-without-commission"
  | "commissions-empty"
  | "commissions-forbidden"
  | "commissions-paid"
  | "commissions-unavailable"
  | "commissions-unreadable"
  | "dashboard-activity-empty"
  | "dashboard-activity-unavailable"
  | "propensity-below-minimum-age"
  | "propensity-empty"
  | "propensity-low-confidence"
  | "propensity-missing-age"
  | "revenue-by-procedure-empty"
  | "revenue-by-procedure-forbidden"
  | "revenue-by-procedure-unavailable"
  | "revenue-by-professional-empty"
  | "revenue-by-professional-forbidden"
  | "revenue-by-professional-unavailable"
  | "revenue-daily-empty"
  | "revenue-daily-forbidden"
  | "revenue-daily-unavailable"
  | "summary-unavailable"
  | "vocabulary-seeded"
  | "vocabulary-unavailable";

const FAULTS: readonly Fault[] = [
  "appointments-in-review",
  "me-forbidden",
  "me-in-team",
  "me-nameless",
  "me-professional-and-admin",
  "me-unavailable",
  "me-without-clinic",
  "me-without-permissions",
  "clinic-without-commission",
  "clinic-timezone-null",
  "clinic-timezone-unknown",
  "clinic-timezone-equivalent",
  "onboarding-pending",
  "professionals-empty",
  "professionals-roster",
  "close-rejected",
  "close-unavailable",
  "close-without-commission",
  "commissions-empty",
  "commissions-forbidden",
  "commissions-paid",
  "commissions-unavailable",
  "commissions-unreadable",
  "dashboard-activity-empty",
  "dashboard-activity-unavailable",
  "propensity-below-minimum-age",
  "propensity-empty",
  "propensity-low-confidence",
  "propensity-missing-age",
  "revenue-by-procedure-empty",
  "revenue-by-procedure-forbidden",
  "revenue-by-procedure-unavailable",
  "revenue-by-professional-empty",
  "revenue-by-professional-forbidden",
  "revenue-by-professional-unavailable",
  "revenue-daily-empty",
  "revenue-daily-forbidden",
  "revenue-daily-unavailable",
  "summary-unavailable",
  "vocabulary-seeded",
  "vocabulary-unavailable",
];

const FAULT_SEPARATOR = "!";

export const ROLES: readonly Role[] = [
  "owner",
  "admin",
  "professional",
  "receptionist",
  "client",
];

export const CLINIC_TIMEZONE = "America/Manaus";

export const CLINIC_OFFSET = "-04:00";

export function atClinic(day: string, time: string): string {
  return `${day}T${time}:00${CLINIC_OFFSET}`;
}

export const CLINIC_TIMEZONE_UNKNOWN = "Marte/Olympus";

export const CLINIC_TIMEZONE_EQUIVALENT = "America/Fortaleza";

export const LOGIN_CREDENTIALS: Record<string, Role> = {
  "owner@luxclin.app.br": "owner",
  "admin@luxclin.app.br": "admin",
  "profissional@luxclin.app.br": "professional",
  "recepcao@luxclin.app.br": "receptionist",
  "cliente@luxclin.app.br": "client",
};

export const SEED_PASSWORD = "password";

export const INVITE_TOKEN = "convite-e2e";

export const EMAIL_CHANGE_TOKENS = {
  valid: "troca-de-email-valida",
  used: "troca-de-email-usada",
  taken: "troca-de-email-endereco-tomado",
  throttled: "troca-de-email-muitas-tentativas",
} as const;

export const EMAIL_CHANGE_CONFIRMED_EMAIL = "novo.endereco@luxclin.app.br";

export const EMAIL_CHANGE_THROTTLE_WAIT_SECONDS = 120;

export const EMAIL_CHANGE_FAILURES = {
  expired: "Este link expirou ou não é mais válido. Peça um novo em Configurações → Segurança.",
  used: "Este link já foi usado.",
  taken: "Este endereço passou a ser usado por outra conta. Seu e-mail atual continua valendo.",
} as const;

export const LOCKED_ACCOUNT_EMAIL = "conta-travada@luxclin.app.br";

const THROTTLED_EMAIL = /^espera-(\d+)@luxclin\.app\.br$/;

export function throttledWaitFrom(email: string | undefined): number | null {
  const seconds = Number(email?.match(THROTTLED_EMAIL)?.[1]);

  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

const RAW_RETRY_AFTER_LOGIN = /^espera-bruta(?:-([^@]+))?@luxclin\.app\.br$/;

export function rawLoginRetryAfterFrom(
  email: string | undefined,
): { header: string | null } | null {
  const match = email?.match(RAW_RETRY_AFTER_LOGIN);

  if (!match) return null;

  return { header: match[1] ?? null };
}

const LOCKED_THEN_THROTTLED_LOGIN = /^travada-espera-(\d+)(?:\+[^@]+)?@luxclin\.app\.br$/;

export function lockedThenThrottledWaitFrom(email: string | undefined): number | null {
  const seconds = Number(email?.match(LOCKED_THEN_THROTTLED_LOGIN)?.[1]);

  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

const PERMISSIONS_SEPARATOR = "^";

const PERMISSION_JOINER = "+";

const SESSION_SEPARATOR = "*";

export function accessTokenFor(
  role: Role,
  fault?: Fault,
  permissions?: readonly string[],
  session?: string,
): string {
  const base = `${ACCESS_PREFIX}${role}`;
  const faulted = fault ? `${base}${FAULT_SEPARATOR}${fault}` : base;
  const token = session ? `${faulted}${SESSION_SEPARATOR}${session}` : faulted;
  return permissions
    ? `${token}${PERMISSIONS_SEPARATOR}${permissions.join(PERMISSION_JOINER)}`
    : token;
}

export function permissionsFromAuthHeader(header: string | undefined): string[] | null {
  if (!header?.includes(PERMISSIONS_SEPARATOR)) return null;
  const marker = header.slice(header.indexOf(PERMISSIONS_SEPARATOR) + 1);
  return marker ? marker.split(PERMISSION_JOINER) : [];
}

export function refreshTokenFor(role: Role): string {
  return `${REFRESH_PREFIX}${role}`;
}

function parseRole(value: string | undefined, prefix: string): Role | null {
  if (!value || !value.startsWith(prefix)) return null;
  const role = value.slice(prefix.length).split(/[!~^*]/)[0] as Role;
  return ROLES.includes(role) ? role : null;
}

export function roleFromAuthHeader(header: string | undefined): Role | null {
  if (!header) return null;
  const token = header.replace(/^Bearer\s+/i, "");
  return parseRole(token, ACCESS_PREFIX);
}

export function roleFromRefreshToken(token: string | undefined): Role | null {
  return parseRole(token, REFRESH_PREFIX);
}

export type RefreshShape =
  | "envelope"
  | "root"
  | "data-null-root"
  | "data-string"
  | "data-array"
  | "body-null"
  | "scalar"
  | "only-access"
  | "only-refresh"
  | "unreadable-body"
  | "aborted-connection"
  | "no-response";

const REFRESH_SHAPES: readonly RefreshShape[] = [
  "envelope",
  "root",
  "data-null-root",
  "data-string",
  "data-array",
  "body-null",
  "scalar",
  "only-access",
  "only-refresh",
  "unreadable-body",
  "aborted-connection",
  "no-response",
];

const SHAPE_PREFIX = `${REFRESH_PREFIX}shape.`;

export function refreshTokenWithShape(shape: RefreshShape): string {
  return `${SHAPE_PREFIX}${shape}`;
}

export function refreshShapeFrom(token: string | undefined): RefreshShape | null {
  if (!token || !token.startsWith(SHAPE_PREFIX)) return null;
  const shape = token.slice(SHAPE_PREFIX.length) as RefreshShape;
  return REFRESH_SHAPES.includes(shape) ? shape : null;
}

const STATUS_PREFIX = `${REFRESH_PREFIX}status.`;

export function refreshTokenWithStatus(status: number, tag?: string): string {
  const token = `${STATUS_PREFIX}${status}`;
  return tag ? `${token}${TAG_SEPARATOR}${tag}` : token;
}

export function refreshStatusFrom(token: string | undefined): number | null {
  if (!token || !token.startsWith(STATUS_PREFIX)) return null;
  const status = Number(token.slice(STATUS_PREFIX.length).split(TAG_SEPARATOR)[0]);
  return Number.isInteger(status) && status >= 400 && status <= 599 ? status : null;
}

export const REVOKED_REFRESH_TOKEN = `${REFRESH_PREFIX}revoked`;

export const UNRECOGNIZED_ACCESS_TOKEN = `${ACCESS_PREFIX}nao-reconhecido`;

const STALE_RENEWAL_PREFIX = `${REFRESH_PREFIX}stale.`;

export function refreshTokenRenewingIntoStale(tag: string): string {
  return `${STALE_RENEWAL_PREFIX}${tag}`;
}

export function renewsIntoStale(token: string | undefined): boolean {
  return Boolean(token?.startsWith(STALE_RENEWAL_PREFIX));
}

const TAG_SEPARATOR = "~";

export function taggedRefreshToken(role: Role, tag: string): string {
  return `${REFRESH_PREFIX}${role}${TAG_SEPARATOR}${tag}`;
}

export function refreshTagFrom(token: string | undefined): string | null {
  if (!token?.startsWith(REFRESH_PREFIX)) return null;
  return token.split(TAG_SEPARATOR)[1] ?? null;
}

const DELAY_MARKER = /\.delay(\d+)$/;

export function delayedRefreshToken(role: Role, tag: string, ms: number): string {
  return taggedRefreshToken(role, `${tag}.delay${ms}`);
}

export function refreshDelayFrom(token: string | undefined): number | null {
  const delay = Number(refreshTagFrom(token)?.match(DELAY_MARKER)?.[1]);
  return Number.isFinite(delay) && delay > 0 ? delay : null;
}

export function faultFromAuthHeader(header: string | undefined): Fault | null {
  if (!header) return null;
  const token = header.replace(/^Bearer\s+/i, "");
  const fault = token
    .split(FAULT_SEPARATOR)[1]
    ?.split(ONBOARDING_SEPARATOR)[0]
    ?.split(PERMISSIONS_SEPARATOR)[0]
    ?.split(SESSION_SEPARATOR)[0] as Fault;
  return FAULTS.includes(fault) ? fault : null;
}

const ONBOARDING_SEPARATOR = "~";

export type OnboardingConflict = { conflict: string; realStep?: string | null };

export type OnboardingSession = {
  step: string;
  tag: string;
  document: string | null;
  conflict: OnboardingConflict | null;
};

export const ONBOARDING_CLINIC_DOCUMENT = "12345678000190";

export const ONBOARDING_CONFLICT_MESSAGES: Record<string, string> = {
  onboarding_step: "Este não é o passo atual do cadastro.",
  clinic_document: "Já existe uma clínica cadastrada com este CNPJ.",
};

const NO_DOCUMENT = "sem-documento";

const NO_CONFLICT = "sem-conflito";

const SAME_STEP = "mesmo-passo";


export function onboardingAccessToken(
  step: string,
  tag: string,
  document: string | null = ONBOARDING_CLINIC_DOCUMENT,
  conflict: OnboardingConflict | null = null,
): string {
  const marker = [
    step,
    tag,
    document ?? NO_DOCUMENT,
    conflict?.conflict ?? NO_CONFLICT,
    conflict?.realStep ?? SAME_STEP,
  ].join(".");
  return `${accessTokenFor("owner", "onboarding-pending")}${ONBOARDING_SEPARATOR}${marker}`;
}

export function onboardingSessionFrom(header: string | undefined): OnboardingSession | null {
  if (!header) return null;
  const marker = header.replace(/^Bearer\s+/i, "").split(ONBOARDING_SEPARATOR)[1];
  if (!marker) return null;
  const [step, tag, document, conflict, realStep] = marker.split(".");
  if (!tag) return null;
  return {
    step,
    tag,
    document: !document || document === NO_DOCUMENT ? null : document,
    conflict:
      !conflict || conflict === NO_CONFLICT
        ? null
        : { conflict, realStep: !realStep || realStep === SAME_STEP ? null : realStep },
  };
}

const ONBOARDING_RENEWAL_PREFIX = `${REFRESH_PREFIX}onboarding.`;

export function refreshTokenRenewingIntoOnboarding(step: string, tag: string): string {
  return `${ONBOARDING_RENEWAL_PREFIX}${step}.${tag}`;
}

export function onboardingRenewalFrom(
  token: string | undefined,
): { step: string; tag: string } | null {
  if (!token?.startsWith(ONBOARDING_RENEWAL_PREFIX)) return null;
  const [step, tag] = token.slice(ONBOARDING_RENEWAL_PREFIX.length).split(".");
  return step && tag ? { step, tag } : null;
}

export type InviteOutcome = "valid" | "refused" | "unavailable" | "throttled";

const INVITE_OUTCOMES: readonly InviteOutcome[] = [
  "valid",
  "refused",
  "unavailable",
  "throttled",
];

export const INVITE_THROTTLE_WAIT_SECONDS = 120;

const INVITE_PREFIX = "e2e-invite.";
const INVITE_TAG_SEPARATOR = "~";

export function inviteToken(outcome: InviteOutcome, tag: string): string {
  return `${INVITE_PREFIX}${outcome}${INVITE_TAG_SEPARATOR}${tag}`;
}

export function inviteOutcomeFrom(token: string | undefined): InviteOutcome {
  if (!token?.startsWith(INVITE_PREFIX)) return "refused";
  const outcome = token
    .slice(INVITE_PREFIX.length)
    .split(INVITE_TAG_SEPARATOR)[0] as InviteOutcome;
  return INVITE_OUTCOMES.includes(outcome) ? outcome : "refused";
}

export const INVITE_NEXT_STEP = "setting_password";

export const RATE_LIMITED_EMAIL = "muitos-pedidos@luxclin.app.br";

// IDs em formato UUID porque o payload de criação valida `*_id` como uuid (Zod).

export const CLINIC_ID = "c1c1c1c1-c1c1-4c1c-8c1c-c1c1c1c1c1c1";

export const IDS = {
  client: "11111111-1111-4111-8111-111111111111",
  procedure: "22222222-2222-4222-8222-222222222222",
  procedureSecond: "22222222-2222-4222-8222-222222222223",
  procedureThird: "22222222-2222-4222-8222-222222222224",
  professional: "33333333-3333-4333-8333-333333333333",
  professionalSecond: "33333333-3333-4333-8333-333333333334",
  professionalThird: "33333333-3333-4333-8333-333333333335",
  room: "44444444-4444-4444-8444-444444444444",
  appointment: "55555555-5555-4555-8555-555555555555",
  appointmentNoAddenda: "55555555-5555-4555-8555-555555555556",
  appointmentDraft: "55555555-5555-4555-8555-555555555557",
  appointmentPending: "55555555-5555-4555-8555-555555555558",
  appointmentUpcoming: "55555555-5555-4555-8555-555555555559",
  appointmentCancelled: "55555555-5555-4555-8555-55555555555a",
  appointmentInProgress: "55555555-5555-4555-8555-55555555555b",
  appointmentCompletedRecent: "55555555-5555-4555-8555-55555555555c",
  appointmentNoShow: "55555555-5555-4555-8555-55555555555d",
  appointmentUnknown: "55555555-5555-4555-8555-5555555555ff",
  clientInactive: "66666666-6666-4666-8666-666666666666",
  equipment: "77777777-7777-4777-8777-777777777777",
  userOwner: "88888888-8888-4888-8888-888888888881",
  userAdmin: "88888888-8888-4888-8888-888888888882",
  userProfessional: "88888888-8888-4888-8888-888888888883",
  userReceptionist: "88888888-8888-4888-8888-888888888884",
  userClient: "88888888-8888-4888-8888-888888888885",
  record: "99999999-9999-4999-8999-999999999991",
  addendum: "99999999-9999-4999-8999-999999999992",
  recordNoAddenda: "99999999-9999-4999-8999-999999999993",
  recordDraft: "99999999-9999-4999-8999-999999999994",
  recordCreated: "99999999-9999-4999-8999-999999999995",
  photoBefore: "99999999-9999-4999-8999-99999999999a",
  photoAfter: "99999999-9999-4999-8999-99999999999b",
  privacyExport: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  privacyDeletion: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  portalUpcoming: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
  portalSoon: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
  portalPast: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3",
  portalCancelled: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4",
  portalCreated: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5",
  maintenanceRoom: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
  maintenanceEquipment: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
  maintenanceCreated: "cccccccc-cccc-4ccc-8ccc-ccccccccccc3",
  alertAllergy: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
  alertCaution: "dddddddd-dddd-4ddd-8ddd-ddddddddddd2",
  alertCreated: "dddddddd-dddd-4ddd-8ddd-ddddddddddd4",
  noteOwn: "ffffffff-ffff-4fff-8fff-fffffffffff1",
  noteOther: "ffffffff-ffff-4fff-8fff-fffffffffff2",
  noteCreated: "ffffffff-ffff-4fff-8fff-fffffffffff3",
  documentConsent: "ffffffff-ffff-4fff-8fff-fffffffffff4",
  documentCreated: "ffffffff-ffff-4fff-8fff-fffffffffff5",
  documentExam: "ffffffff-ffff-4fff-8fff-fffffffffff6",
} as const;

export const USERS: Record<Role, { id: string; name: string; email: string; roles: Role[] }> = {
  owner: {
    id: IDS.userOwner,
    name: "Owner E2E",
    email: "owner@luxclin.app.br",
    roles: ["owner"],
  },
  admin: {
    id: IDS.userAdmin,
    name: "Admin E2E",
    email: "admin@luxclin.app.br",
    roles: ["admin"],
  },
  professional: {
    id: IDS.userProfessional,
    name: "Profissional E2E",
    email: "profissional@luxclin.app.br",
    roles: ["professional"],
  },
  receptionist: {
    id: IDS.userReceptionist,
    name: "Recepção E2E",
    email: "recepcao@luxclin.app.br",
    roles: ["receptionist"],
  },
  client: {
    id: IDS.userClient,
    name: "Cliente E2E",
    email: "cliente@luxclin.app.br",
    roles: ["client"],
  },
};

export const CLIENTS = [
  {
    id: IDS.client,
    full_name: "Paciente E2E",
    cpf: "000.000.000-00",
    phone: "(48) 90000-0000",
    email: "paciente@luxclin.app.br",
    birth_date: null,
    age: null,
    gender: null,
    notes: null,
    guardian_name: null,
    guardian_cpf: null,
    is_active: true,
    is_vip: true,
    created_at: "2026-08-01T12:00:00",
    updated_at: "2026-08-01T12:00:00",
  },
  {
    id: IDS.clientInactive,
    full_name: "Paciente Inativo E2E",
    cpf: "111.111.111-11",
    phone: "(48) 91111-1111",
    email: "inativo@luxclin.app.br",
    birth_date: null,
    age: null,
    gender: null,
    notes: null,
    guardian_name: null,
    guardian_cpf: null,
    is_active: false,
    is_vip: false,
    created_at: "2026-08-01T12:00:00",
    updated_at: "2026-08-01T12:00:00",
  },
];

const CLIENT_LIST_FIELDS: Record<
  string,
  { completed_sessions: number; last_visit: string | null; is_new: boolean }
> = {
  [IDS.client]: {
    completed_sessions: 7,
    last_visit: "2026-08-16T03:30:00.000000Z",
    is_new: false,
  },
  [IDS.clientInactive]: {
    completed_sessions: 0,
    last_visit: null,
    is_new: true,
  },
};

export const CLIENT_LIST_ITEMS = CLIENTS.map((client) => ({
  ...client,
  ...CLIENT_LIST_FIELDS[client.id],
}));

export const CLIENT_APPOINTMENTS = [
  {
    id: IDS.appointment,
    status: "completed",
    starts_at: "2026-07-01T12:00:00Z",
    ends_at: "2026-07-01T13:00:00Z",
    price: "150.00",
    procedure: { id: IDS.procedure, name: "Limpeza de Pele" },
    professional: { id: IDS.professional, name: "Dra. E2E" },
  },
  {
    id: IDS.appointmentInProgress,
    status: "in_progress",
    starts_at: "2026-08-18T13:00:00Z",
    ends_at: "2026-08-18T14:00:00Z",
    price: "90.00",
    procedure: { id: IDS.procedureSecond, name: "Massagem Relaxante" },
    professional: { id: IDS.professional, name: "Dra. E2E" },
  },
  {
    id: IDS.appointmentCompletedRecent,
    status: "completed",
    starts_at: "2026-08-15T17:00:00Z",
    ends_at: "2026-08-15T18:00:00Z",
    price: "180.00",
    procedure: { id: IDS.procedureThird, name: "Drenagem Linfática" },
    professional: { id: IDS.professional, name: "Dra. E2E" },
  },
];

export const CLIENT_SUMMARY = {
  completed_sessions: 7,
  first_visit: "2024-02-01T03:30:00.000000Z",
  last_visit: "2026-08-16T03:30:00.000000Z",
  next_appointment: "2026-10-01T03:30:00.000000Z",
  total_investment: 720,
};

export const PORTAL_NOW = "2026-08-19T12:00:00-03:00";

export const PORTAL_PROFILE = {
  id: IDS.client,
  name: USERS.client.name,
  email: USERS.client.email,
  phone: "(48) 93333-2222",
};

export const PORTAL_APPOINTMENTS = [
  {
    id: IDS.portalUpcoming,
    status: "confirmed",
    starts_at: "2026-08-25T14:00:00-03:00",
    ends_at: "2026-08-25T15:00:00-03:00",
    price: "150.00",
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    professional: { id: IDS.professional, name: "Dra. E2E" },
  },
  {
    id: IDS.portalSoon,
    status: "pending",
    starts_at: "2026-08-20T09:00:00-03:00",
    ends_at: "2026-08-20T09:30:00-03:00",
    price: "80.00",
    procedure: { id: IDS.procedureSecond, name: "Massagem Relaxante", duration_minutes: 30 },
    professional: { id: IDS.professional, name: "Dra. E2E" },
  },
  {
    id: IDS.portalPast,
    status: "completed",
    starts_at: "2026-07-01T09:00:00-03:00",
    ends_at: "2026-07-01T10:00:00-03:00",
    price: "150.00",
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    professional: { id: IDS.professional, name: "Dra. E2E" },
  },
  {
    id: IDS.portalCancelled,
    status: "cancelled",
    starts_at: "2026-06-15T10:00:00-03:00",
    ends_at: "2026-06-15T11:00:00-03:00",
    price: "150.00",
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    professional: { id: IDS.professional, name: "Dra. E2E" },
  },
];

export const PORTAL_PROCEDURES = [
  {
    id: IDS.procedure,
    name: "Limpeza de Pele",
    description: "Limpeza de pele profunda",
    duration_minutes: 60,
    price: "150.00",
  },
  {
    id: IDS.procedureSecond,
    name: "Massagem Relaxante",
    description: null,
    duration_minutes: 30,
    price: "80.00",
  },
];

export const PORTAL_AVAILABILITY_DATE = "2026-08-27";

export const PORTAL_CLOSED_DATE = "2026-08-30";

export const PORTAL_AVAILABILITY = [
  {
    starts_at: "2026-08-27T09:00:00-03:00",
    professional: { id: IDS.professional, name: "Dra. E2E" },
  },
  {
    starts_at: "2026-08-27T10:00:00-03:00",
    professional: { id: IDS.professional, name: "Dra. E2E" },
  },
  {
    starts_at: "2026-08-27T14:00:00-03:00",
    professional: { id: IDS.professionalSecond, name: "Dr. E2E Segundo" },
  },
];

export const PORTAL_TAKEN_SLOT = "2026-08-27T10:00:00-03:00";

export const PROFESSIONALS = [{ id: IDS.professional, name: "Dra. E2E" }];

export const PROCEDURE_CATEGORY_LABELS: Record<string, string> = {
  facial: "Facial",
  body: "Corporal",
  technology: "Tecnologia",
  injectable: "Injetáveis",
  evaluation: "Avaliação",
  other: "Outros",
};

export const PROCEDURES = [
  {
    id: IDS.procedure,
    name: "Limpeza de Pele",
    description: "Limpeza de pele profunda",
    category: "facial" as string | null,
    category_label: "Facial" as string | null,
    duration_minutes: 60,
    price: "150.00",
    commission_type: "percentage",
    commission_value: "10.00",
    room_required: false,
    available_online: true,
    is_active: true,
    min_age: null,
    max_age: null,
    equipment: [{ id: IDS.equipment, name: "Laser CO2" }],
    professionals: PROFESSIONALS,
    created_at: "2026-08-01T12:00:00",
    updated_at: "2026-08-01T12:00:00",
  },
];

export const CATALOG_IDS = {
  drainage: "22222222-2222-4222-8222-2222222222c1",
  cryolipolysis: "22222222-2222-4222-8222-2222222222c2",
};

export const PROCEDURE_CATALOG = [
  PROCEDURES[0],
  {
    ...PROCEDURES[0],
    id: CATALOG_IDS.drainage,
    name: "Drenagem Linfática",
    category: "body",
    category_label: "Corporal",
    equipment: [],
    professionals: [],
  },
  {
    ...PROCEDURES[0],
    id: CATALOG_IDS.cryolipolysis,
    name: "Criolipólise",
    category: "technology",
    category_label: "Tecnologia",
    is_active: false,
    equipment: [],
    professionals: [],
  },
];

export const ROOMS = [
  { id: IDS.room, name: "Sala 1", capacity: 2, is_active: true, created_at: "2026-08-01T12:00:00" },
];

export const EQUIPMENT = [
  {
    id: IDS.equipment,
    name: "Laser CO2",
    model: "LX-100",
    serial_number: "SN-0001",
    is_active: true,
    room_id: IDS.room,
    room: ROOMS[0],
    sessions_count: 0,
    created_at: "2026-08-01T12:00:00",
  },
];

const STAFF_MATRIX = [
  "appointments.view-all",
  "appointments.create",
  "appointments.edit",
  "appointments.check-in",
  "appointments.view-own",
  "medical-records.view",
  "medical-records.create",
  "medical-records.update",
  "medical-records.full-access",
  "patients.view",
  "patients.create",
  "patients.edit",
  "patients.delete",
  "patients.view-identity",
  "financial.view-reports",
  "financial.view-own-commissions",
  "dashboard.view",
  "analytics.view",
  "privacy.manage",
  "resources.manage",
  "settings.manage-services",
  "settings.view-clinic",
  "settings.manage-clinic",
  "settings.manage-team",
  "users.view",
  "users.manage",
  "professionals.view",
  "professionals.manage",
] as const;

export const ROLE_PERMISSIONS: Record<string, readonly string[]> = {
  owner: STAFF_MATRIX,
  admin: STAFF_MATRIX.filter((permission) => permission !== "appointments.view-own"),
  professional: [
    "appointments.check-in",
    "appointments.view-own",
    "medical-records.view",
    "medical-records.create",
    "medical-records.update",
    "financial.view-own-commissions",
    "settings.view-clinic",
  ],
  receptionist: [
    "appointments.view-all",
    "appointments.create",
    "appointments.edit",
    "appointments.check-in",
    "patients.view",
    "patients.create",
    "patients.edit",
    "patients.view-identity",
    "dashboard.view",
    "settings.view-clinic",
    "professionals.view",
  ],
  client: ["patients.view-own-portal"],
};

export function permissionsOfRoles(roles: readonly string[]): string[] {
  return [...new Set(roles.flatMap((role) => ROLE_PERMISSIONS[role] ?? []))];
}

export const PERMISSION_MODULES = [
  {
    key: "appointments",
    label: "Agenda",
    permissions: [
      { key: "appointments.view-all", label: "Ver a agenda da clínica" },
      { key: "appointments.create", label: "Criar agendamentos" },
      { key: "appointments.edit", label: "Editar agendamentos" },
      { key: "appointments.check-in", label: "Fazer check-in" },
      { key: "appointments.view-own", label: "Ver a própria agenda" },
    ],
  },
  {
    key: "medical-records",
    label: "Prontuário",
    permissions: [
      { key: "medical-records.view", label: "Ver prontuários" },
      { key: "medical-records.create", label: "Criar registros no prontuário" },
      { key: "medical-records.update", label: "Editar registros no prontuário" },
      {
        key: "medical-records.full-access",
        label: "Acessar e alterar o prontuário de qualquer profissional",
      },
    ],
  },
  {
    key: "patients",
    label: "Pacientes",
    permissions: [
      { key: "patients.view", label: "Ver pacientes" },
      { key: "patients.create", label: "Cadastrar pacientes" },
      { key: "patients.edit", label: "Editar pacientes" },
      { key: "patients.delete", label: "Excluir pacientes" },
      { key: "patients.view-identity", label: "Ver CPF e data de nascimento completos" },
    ],
  },
  {
    key: "financial",
    label: "Financeiro",
    permissions: [
      { key: "financial.view-reports", label: "Ver relatórios financeiros" },
      { key: "financial.view-own-commissions", label: "Ver as próprias comissões" },
    ],
  },
  {
    key: "dashboard",
    label: "Painel",
    permissions: [{ key: "dashboard.view", label: "Ver o painel da clínica" }],
  },
  {
    key: "analytics",
    label: "Análises",
    permissions: [{ key: "analytics.view", label: "Ver análises e recomendações" }],
  },
  {
    key: "privacy",
    label: "Privacidade",
    permissions: [{ key: "privacy.manage", label: "Gerenciar solicitações de privacidade" }],
  },
  {
    key: "resources",
    label: "Recursos físicos",
    permissions: [{ key: "resources.manage", label: "Gerenciar salas e equipamentos" }],
  },
  {
    key: "settings",
    label: "Configurações",
    permissions: [
      { key: "settings.manage-services", label: "Gerenciar procedimentos" },
      { key: "settings.view-clinic", label: "Ver a configuração da clínica" },
      { key: "settings.manage-clinic", label: "Alterar a configuração da clínica" },
      { key: "settings.manage-team", label: "Gerenciar as permissões da equipe" },
    ],
  },
  {
    key: "users",
    label: "Usuários",
    permissions: [
      { key: "users.view", label: "Ver usuários" },
      { key: "users.manage", label: "Cadastrar e editar usuários" },
    ],
  },
  {
    key: "professionals",
    label: "Profissionais",
    permissions: [
      { key: "professionals.view", label: "Ver profissionais" },
      { key: "professionals.manage", label: "Gerenciar profissionais e ausências" },
    ],
  },
] as const;

export const MATRIX_ROLES = ["owner", "admin", "professional", "receptionist"] as const;

export const PERMISSION_MATRIX = {
  modules: PERMISSION_MODULES,
  roles: MATRIX_ROLES.map((name) => ({
    name,
    editable: name !== "owner",
    permissions: ROLE_PERMISSIONS[name],
  })),
};

export const STAFF = [
  {
    id: IDS.userOwner,
    name: "Owner E2E",
    email: "owner@luxclin.app.br",
    clinic_id: CLINIC_ID,
    roles: ["owner"],
    permissions: ROLE_PERMISSIONS.owner,
    is_active: true,
    pending_email: null,
    pending_activation: false,
    email_verified_at: "2026-08-01T12:00:00",
    created_at: "2026-08-01T12:00:00",
  },
  {
    id: IDS.userAdmin,
    name: "Admin E2E",
    email: "admin@luxclin.app.br",
    clinic_id: CLINIC_ID,
    roles: ["admin"],
    permissions: ROLE_PERMISSIONS.admin,
    is_active: true,
    pending_email: null,
    pending_activation: false,
    email_verified_at: "2026-08-01T12:00:00",
    created_at: "2026-08-01T12:00:00",
  },
  {
    id: IDS.userProfessional,
    name: "Profissional E2E",
    email: "profissional@luxclin.app.br",
    clinic_id: CLINIC_ID,
    roles: ["professional"],
    permissions: ROLE_PERMISSIONS.professional,
    is_active: true,
    pending_email: null,
    pending_activation: false,
    email_verified_at: "2026-08-01T12:00:00",
    created_at: "2026-08-01T12:00:00",
  },
  {
    id: IDS.userReceptionist,
    name: "Recepção E2E",
    email: "recepcao@luxclin.app.br",
    clinic_id: CLINIC_ID,
    roles: ["receptionist"],
    permissions: ROLE_PERMISSIONS.receptionist,
    is_active: true,
    pending_email: null,
    pending_activation: true,
    email_verified_at: null,
    created_at: "2026-08-01T12:00:00",
  },
];

export const CLINIC_BUSINESS_HOURS = [
  { weekday: 0, is_open: false, opening_time: null, closing_time: null },
  { weekday: 1, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 2, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 3, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 4, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 5, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 6, is_open: true, opening_time: "08:00", closing_time: "12:00" },
];

export const CLINIC_SETTINGS = {
  id: CLINIC_ID,
  name: "Clínica E2E",
  legal_name: "Clínica E2E Ltda",
  document: "12.345.678/0001-90",
  email: "contato@clinica-e2e.app.br",
  phone: "(48) 3333-0000",
  address: {
    zip_code: "88000-000",
    street: "Rua das Flores",
    number: "100",
    complement: "Sala 2",
    district: "Centro",
    city: "Florianópolis",
    state: "SC",
  },
  notifications: {
    appointment_reminder: true,
    appointment_confirmation: true,
    schedule_review: false,
  },
  timezone: "America/Sao_Paulo",
  uses_commission: true,
  opening_time: "08:00",
  closing_time: "18:00",
  business_hours: CLINIC_BUSINESS_HOURS,
};

export function currentPeriod(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_SETTINGS.timezone,
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
}

export function currentDate(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_SETTINGS.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export const MEDICAL_RECORD_PDF = "%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n";

const PIXEL_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

export const RECORD_PHOTOS = [
  {
    id: IDS.photoBefore,
    type: "before",
    url: PIXEL_PNG,
    thumbnail_url: PIXEL_PNG,
    created_at: "2026-07-01T10:05:00",
  },
  {
    id: IDS.photoAfter,
    type: "after",
    url: PIXEL_PNG,
    thumbnail_url: PIXEL_PNG,
    created_at: "2026-07-01T10:10:00",
  },
];

export const ADDENDUM_ON_CREATE = {
  id: IDS.addendum,
  clinical_record_id: IDS.record,
  author_id: IDS.userProfessional,
  notes: "Paciente orientada a retornar em 30 dias.",
  created_at: "2026-07-02T13:00:00Z",
};

export const RECORD_ADDENDUM = {
  ...ADDENDUM_ON_CREATE,
  author_name: "Profissional E2E",
};

export const MEDICAL_RECORD = {
  id: IDS.record,
  appointment_id: IDS.appointment,
  client_id: IDS.client,
  professional_id: IDS.professional,
  notes: "Sessão inicial de limpeza de pele.",
  skin_observations: ["Oleosidade na zona T"],
  applied_products: ["Ácido salicílico"],
  status: "finalized",
  finalized_at: "2026-07-01T10:00:00",
  photos: RECORD_PHOTOS,
  addenda: [RECORD_ADDENDUM],
  created_at: "2026-07-01T10:00:00",
  updated_at: "2026-07-01T10:00:00",
};

export type StubRecordState = "draft" | "finalized";

export const RECORD_STATES: Record<string, StubRecordState> = {
  [IDS.record]: "finalized",
  [IDS.recordNoAddenda]: "finalized",
  [IDS.recordDraft]: "draft",
  [IDS.recordCreated]: "draft",
};

export const RECORD_BY_APPOINTMENT: Record<string, string> = {
  [IDS.appointment]: IDS.record,
  [IDS.appointmentDraft]: IDS.recordDraft,
  [IDS.appointmentNoAddenda]: IDS.recordNoAddenda,
};

export const DRAFT_NOTES_SUMMARY = "Primeira sessão de microagulhamento; rascunho em aberto.";
export const DRAFT_NOTES =
  "Primeira sessão de microagulhamento; rascunho em aberto. Profundidade de 0,5 mm na região malar e 0,25 mm na periorbital, sem intercorrências.";
export const DRAFT_OBSERVATION = "Ressecada";
export const DRAFT_PRODUCT = "Vitamina C";

// Vocabulário da clínica: só responde assim sob a falha `vocabulary-seeded`,
// porque lista não vazia por padrão quebraria as contagens já asseguradas nas
// sugestões vindas do histórico do paciente.
export const CLINIC_PRODUCT_VOCABULARY = [
  { name: "Ácido hialurônico", uses: 12 },
  { name: "Vitamina C", uses: 9 },
  { name: "Ácido glicólico", uses: 8 },
  { name: "Peeling de cristal", uses: 7 },
  { name: "Máscara de argila", uses: 6 },
  { name: "Protetor solar FPS 50", uses: 5 },
  { name: "Sérum de niacinamida", uses: 4 },
  { name: "Toxina botulínica", uses: 4 },
  { name: "Bioestimulador de colágeno", uses: 3 },
  { name: "Enzima recombinante", uses: 2 },
  { name: "Ácido mandélico", uses: 2 },
  { name: "Gel de calêndula", uses: 1 },
];

export const TIMELINE = [
  {
    id: IDS.recordDraft,
    appointment_id: IDS.appointmentDraft,
    date: "2026-07-15T17:00:00.000000Z",
    procedure_name: "Microagulhamento",
    professional_name: "Dra. E2E",
    notes_summary: DRAFT_NOTES_SUMMARY,
    notes: DRAFT_NOTES,
    skin_observations: [DRAFT_OBSERVATION],
    applied_products: [DRAFT_PRODUCT],
    status: "draft",
    photos: [],
    addenda: [],
  },
  {
    id: IDS.record,
    appointment_id: IDS.appointment,
    date: "2026-07-01T17:00:00.000000Z",
    procedure_name: "Limpeza de Pele",
    professional_name: "Dra. E2E",
    notes_summary: "Sessão inicial de limpeza de pele.",
    notes: "Sessão inicial de limpeza de pele. Extração de comedões na zona T.",
    skin_observations: ["Oleosidade na zona T"],
    applied_products: ["Ácido salicílico"],
    status: "finalized",
    photos: RECORD_PHOTOS,
    addenda: [RECORD_ADDENDUM],
  },
  {
    id: IDS.recordNoAddenda,
    appointment_id: IDS.appointmentNoAddenda,
    date: "2026-06-01T17:00:00.000000Z",
    procedure_name: "Peeling Químico",
    professional_name: "Dra. E2E",
    notes_summary: "Peeling superficial sem intercorrências.",
    notes: "Peeling superficial sem intercorrências.",
    skin_observations: [],
    applied_products: [],
    status: "finalized",
    photos: [],
    addenda: [],
  },
];

type StubPhoto = {
  id: string;
  type: string;
  url: string;
  thumbnail_url: string;
  created_at: string;
};

export type ComparisonSession = {
  id: string;
  date: string;
  procedure_name: string | null;
  professional_name: string | null;
  before_photos: StubPhoto[];
  after_photos: StubPhoto[];
};

export function comparisonSessionFor(recordId: string): ComparisonSession | null {
  const entry = TIMELINE.find((item) => item.id === recordId);
  if (!entry) return null;

  const photos = entry.photos as StubPhoto[];
  return {
    id: entry.id,
    // Mesmo valor que a linha do tempo entrega: o comparativo não reformata a data.
    date: entry.date,
    procedure_name: entry.procedure_name,
    professional_name: entry.professional_name,
    before_photos: photos.filter((photo) => photo.type === "before"),
    after_photos: photos.filter((photo) => photo.type === "after"),
  };
}

export const PRIVACY_REQUESTS = [
  {
    id: IDS.privacyExport,
    client_id: IDS.client,
    type: "export",
    status: "pending",
    executed_by: null,
    executed_by_name: null,
    executed_at: null,
    created_at: "2026-07-10T12:00:00",
    updated_at: "2026-07-10T12:00:00",
  },
];

export const PRIVACY_REQUEST_IDS: readonly string[] = [
  ...PRIVACY_REQUESTS.map((request) => request.id),
  IDS.privacyDeletion,
];

export const PRIVACY_EXPORT = {
  client: { id: IDS.client, full_name: "Paciente E2E" },
  records: [MEDICAL_RECORD],
  notes: [
    {
      id: IDS.noteOwn,
      content: "Paciente relatou melhora da sensibilidade após a segunda sessão.",
      author: { id: IDS.userProfessional, name: "Profissional E2E" },
      created_at: "2026-08-10T13:00:00.000000Z",
      updated_at: "2026-08-10T13:00:00.000000Z",
    },
  ],
  documents: [
    {
      id: IDS.documentConsent,
      name: "Termo de consentimento assinado",
      category: "consent",
      category_label: "Termo de consentimento",
      mime_type: "application/pdf",
      size: 245760,
      uploaded_by: { id: IDS.userAdmin, name: "Admin E2E" },
      created_at: "2026-08-05T13:00:00.000000Z",
    },
  ],
};

export const AVAILABILITY = [
  atClinic("2026-08-03", "09:00"),
  atClinic("2026-08-03", "10:00"),
  atClinic("2026-08-03", "11:00"),
];

export const APPOINTMENTS = [
  {
    id: IDS.appointment,
    status: "confirmed",
    starts_at: atClinic("2026-08-03", "09:00"),
    ends_at: atClinic("2026-08-03", "10:00"),
    price: "150.00",
    notes: null,
    review_reason: null,
    cancelled_at: null,
    cancellation_reason: null,
    late_cancellation: false,
    client_id: IDS.client,
    professional_id: IDS.professional,
    procedure_id: IDS.procedure,
    room_id: IDS.room,
    equipment_ids: [],
    client: { id: IDS.client, name: "Paciente E2E" },
    professional: { id: IDS.professional, name: "Dra. E2E" },
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    room: { id: IDS.room, name: "Sala 1" },
    created_at: "2026-08-01T12:00:00",
  },
];

// Datas absolutas: o teste fixa o relógio em REVIEW_TODAY para que a janela de
// varredura da agenda (28 dias) caia sobre este conjunto.

export const REVIEW_TODAY = "2026-09-07";

export const PROFESSIONAL_IN_REVIEW = { id: IDS.professionalSecond, name: "Dr. Bento E2E" };

function professionalResource(
  person: { id: string; name: string; email: string },
  overrides: Partial<Professional> = {},
): Professional {
  return {
    ...person,
    is_owner: false,
    is_active: true,
    pending_activation: false,
    job_title: null,
    council_registration: null,
    specialties: [],
    procedure_ids: [],
    upcoming_appointments_count: 0,
    current_absence: null,
    next_absence: null,
    ...overrides,
  };
}

const TEAM_PROFESSIONAL = professionalResource(
  { ...PROFESSIONALS[0], email: "dra.e2e@luxclin.app.br" },
  {
    job_title: "Biomédica esteta",
    council_registration: "CRBM 12345",
    specialties: [{ value: "facial", label: "Facial" }],
    procedure_ids: [IDS.procedure],
  },
);

const TEAM_PROFESSIONAL_IN_REVIEW = professionalResource(
  { ...PROFESSIONAL_IN_REVIEW, email: "bento.e2e@luxclin.app.br" },
  { job_title: "Dermatologista" },
);

const TEAM_OWNER = professionalResource(
  { id: USERS.owner.id, name: USERS.owner.name, email: USERS.owner.email },
  { is_owner: true },
);

export const TEAM = [TEAM_PROFESSIONAL, TEAM_OWNER];

export const TEAM_WITH_REVIEW = [TEAM_PROFESSIONAL, TEAM_PROFESSIONAL_IN_REVIEW, TEAM_OWNER];

export const ROSTER_IDS = {
  onLeave: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  invited: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  inactive: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
};

const ALL_DAY_ABSENCE_ENDING_OCT_5 = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
  starts_at: "2026-09-20T04:00:00.000Z",
  ends_at: "2026-10-06T04:00:00.000Z",
  reason: "Férias",
};

export const FUTURE_ABSENCE = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
  starts_at: "2026-11-02T04:00:00.000Z",
  ends_at: "2026-11-05T04:00:00.000Z",
  reason: null,
};

export const PROFESSIONALS_ROSTER: readonly Professional[] = [
  professionalResource(
    { id: ROSTER_IDS.onLeave, name: "Ana Ausente", email: "ana.ausente@luxclin.app.br" },
    {
      pending_activation: true,
      job_title: "Esteticista",
      specialties: [{ value: "facial", label: "Facial" }],
      current_absence: ALL_DAY_ABSENCE_ENDING_OCT_5,
    },
  ),
  professionalResource(
    { id: ROSTER_IDS.invited, name: "Bruno Convidado", email: "bruno.convidado@luxclin.app.br" },
    {
      pending_activation: true,
      council_registration: "CRM 999",
      upcoming_appointments_count: 2,
      next_absence: FUTURE_ABSENCE,
    },
  ),
  professionalResource(
    { id: ROSTER_IDS.inactive, name: "Carla Inativa", email: "carla.inativa@luxclin.app.br" },
    {
      is_active: false,
      pending_activation: true,
      job_title: "Fisioterapeuta",
      council_registration: "CREFITO 777",
      specialties: [
        { value: "body", label: "Corporal" },
        { value: "technology", label: "Tecnologia" },
      ],
      upcoming_appointments_count: 2,
      current_absence: ALL_DAY_ABSENCE_ENDING_OCT_5,
    },
  ),
  TEAM_PROFESSIONAL,
  TEAM_OWNER,
];

function reviewAppointment(
  id: string,
  startsAt: string,
  patient: string,
  overrides: {
    status?: string;
    review_reason?: string | null;
    professional?: { id: string; name: string };
  } = {},
): Record<string, unknown> {
  const professional = overrides.professional ?? { id: IDS.professional, name: "Dra. E2E" };
  const day = startsAt.slice(0, 10);
  const hour = Number(startsAt.slice(11, 13));

  return {
    ...APPOINTMENTS[0],
    id,
    status: overrides.status ?? "pending",
    starts_at: `${startsAt}${CLINIC_OFFSET}`,
    ends_at: atClinic(day, `${String(hour + 1).padStart(2, "0")}:00`),
    review_reason: overrides.review_reason ?? null,
    professional_id: professional.id,
    client: { id: IDS.client, name: patient },
    professional,
    created_at: `${day}T07:00:00`,
  };
}

export const REVIEW_REASONS = {
  first: "Documentação do paciente incompleta.",
  second: "A sala reservada ficou indisponível neste horário.",
  cancelled: "Faltava o termo de consentimento assinado.",
  completed: "O procedimento mudou de duração depois da confirmação.",
} as const;

export const APPOINTMENTS_IN_REVIEW: Record<string, unknown>[] = [
  reviewAppointment("55555555-5555-4555-8555-5555555555b1", "2026-09-09T09:00:00", "Ana Revisada", {
    review_reason: REVIEW_REASONS.first,
  }),
  reviewAppointment("55555555-5555-4555-8555-5555555555b2", "2026-09-21T14:00:00", "Bento Revisado", {
    status: "confirmed",
    review_reason: REVIEW_REASONS.second,
    professional: PROFESSIONAL_IN_REVIEW,
  }),
  reviewAppointment("55555555-5555-4555-8555-5555555555b3", "2026-09-08T08:00:00", "Carla Cancelada", {
    status: "cancelled",
    review_reason: REVIEW_REASONS.cancelled,
  }),
  reviewAppointment("55555555-5555-4555-8555-5555555555b4", "2026-09-10T11:00:00", "Davi Atendido", {
    status: "completed",
    review_reason: REVIEW_REASONS.completed,
  }),
  reviewAppointment("55555555-5555-4555-8555-5555555555b5", "2026-09-09T10:00:00", "Elisa Aguardando"),
  reviewAppointment("55555555-5555-4555-8555-5555555555b6", "2026-09-01T09:00:00", "Fábio Passado", {
    review_reason: "Devolvido antes da janela consultada.",
  }),
  reviewAppointment("55555555-5555-4555-8555-5555555555b7", "2026-10-20T09:00:00", "Gisele Distante", {
    review_reason: "Devolvido depois da janela consultada.",
  }),
];

export const ROSTER_APPOINTMENTS: Record<string, unknown>[] = [
  reviewAppointment("66666666-6666-4666-8666-6666666666d1", "2026-10-14T09:00:00", "Paciente da Manhã", {
    professional: { id: ROSTER_IDS.invited, name: "Bruno Convidado" },
  }),
  reviewAppointment("66666666-6666-4666-8666-6666666666d2", "2026-10-14T15:00:00", "Paciente da Tarde", {
    status: "confirmed",
    professional: { id: ROSTER_IDS.invited, name: "Bruno Convidado" },
  }),
];

export type StubAppointmentState =
  | "pending"
  | "confirmed"
  | "upcoming"
  | "cancelled"
  | "in_progress"
  | "completed";

export const APPOINTMENT_STATES: Record<string, StubAppointmentState> = {
  [IDS.appointment]: "confirmed",
  [IDS.appointmentPending]: "pending",
  [IDS.appointmentUpcoming]: "upcoming",
  [IDS.appointmentCancelled]: "cancelled",
  [IDS.appointmentInProgress]: "in_progress",
  [IDS.appointmentDraft]: "in_progress",
  [IDS.appointmentNoAddenda]: "completed",
};

export function appointmentWithStatus(
  id: string,
  status: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return { ...APPOINTMENTS[0], id, status, ...overrides };
}

const APPOINTMENT_RELATIONS = ["client", "professional", "procedure", "room"];

export function cancelledAppointment(id: string, reason: string): Record<string, unknown> {
  const withoutRelations = Object.fromEntries(
    Object.entries(APPOINTMENTS[0]).filter(([field]) => !APPOINTMENT_RELATIONS.includes(field)),
  );

  return {
    ...withoutRelations,
    id,
    status: "cancelled",
    cancelled_at: atClinic("2026-08-02", "12:00"),
    cancellation_reason: reason,
    late_cancellation: true,
    review_reason: null,
  };
}

// Os monetários vêm em STRING, como o backend serializa decimais, e o mesmo
// `meta` carrega paginação e totais do período.

export type StubCommission = {
  id: string;
  appointment_date: string;
  procedure_name: string;
  professional_name: string;
  price: string;
  commission_type: "percentage" | "fixed";
  commission_value: string;
  amount: string;
  status: "open" | "paid";
};

/** O backend pagina o extrato em blocos fixos e ignora `per_page`. */
export const COMMISSION_PAGE_SIZE = 20;

export const OTHER_PROFESSIONAL = "Dra. Helena Prado";

function commissionId(index: number): string {
  return `bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb${String(index).padStart(2, "0")}`;
}

function filler(index: number): StubCommission {
  return {
    id: commissionId(index),
    // 17:00Z = 14:00 em America/Sao_Paulo: um dia por comissão, sem virada.
    appointment_date: `2026-08-${String(index + 6).padStart(2, "0")}T17:00:00.000Z`,
    procedure_name: `Sessão de manutenção ${index}`,
    professional_name: OTHER_PROFESSIONAL,
    price: "100.00",
    commission_type: "percentage",
    commission_value: "10",
    amount: "10.00",
    status: "open",
  };
}

export const COMMISSIONS: readonly StubCommission[] = [
  {
    id: commissionId(1),
    appointment_date: "2026-08-03T17:00:00.000Z",
    procedure_name: "Limpeza de pele profunda",
    professional_name: USERS.professional.name,
    price: "150.00",
    commission_type: "percentage",
    commission_value: "30",
    amount: "45.00",
    status: "open",
  },
  {
    id: commissionId(2),
    appointment_date: "2026-08-05T13:30:00.000Z",
    procedure_name: "Aplicação de toxina botulínica",
    professional_name: OTHER_PROFESSIONAL,
    price: "1200.50",
    commission_type: "fixed",
    commission_value: "80.00",
    amount: "80.00",
    status: "open",
  },
  {
    id: commissionId(3),
    appointment_date: "2026-08-07T20:45:00.000Z",
    procedure_name: "Peeling de diamante",
    professional_name: USERS.professional.name,
    price: "2000.00",
    commission_type: "percentage",
    commission_value: "12.5",
    amount: "250.00",
    status: "open",
  },
  ...Array.from({ length: 20 }, (_, position) => filler(position + 4)),
];

/**
 * A comissão traz só o nome do profissional, e o recorte chega por id: este é o
 * vínculo que no backend é chave estrangeira.
 */
export const COMMISSION_PROFESSIONALS: readonly { id: string; name: string }[] = [
  { id: IDS.professional, name: USERS.professional.name },
  { id: IDS.professionalSecond, name: OTHER_PROFESSIONAL },
];

export const PROFESSIONAL_WITHOUT_COMMISSIONS = {
  id: IDS.professionalThird,
  name: "Dra. Íris E2E",
};

/**
 * Recorte por profissional. Id que a clínica não conhece — de outra clínica ou
 * inexistente — não é erro: devolve coleção vazia, como o backend.
 */
export function commissionsOf(
  items: readonly StubCommission[],
  professionalId: string,
): readonly StubCommission[] {
  if (!professionalId) return items;

  const name = COMMISSION_PROFESSIONALS.find(
    (professional) => professional.id === professionalId,
  )?.name;

  return name ? items.filter((commission) => commission.professional_name === name) : [];
}

export function ownCommissions(items: readonly StubCommission[]): readonly StubCommission[] {
  return items.filter((commission) => commission.professional_name === USERS.professional.name);
}

export const OWN_COMMISSIONS: readonly StubCommission[] = ownCommissions(COMMISSIONS);

/**
 * Coleção própria de um único período: qualquer outro mês cai na coleção padrão.
 * É o que permite distinguir "a tela consultou o outro mês" de "a tela nem
 * refez a busca" — as duas mostrariam a mesma tabela se a resposta não mudasse.
 */
export const PRIOR_PERIOD = "2026-07";

export const PRIOR_PERIOD_COMMISSIONS: readonly StubCommission[] = [
  {
    id: commissionId(90),
    appointment_date: "2026-07-14T17:00:00.000Z",
    procedure_name: "Drenagem linfática",
    professional_name: USERS.professional.name,
    price: "300.00",
    commission_type: "percentage",
    commission_value: "20",
    amount: "60.00",
    status: "open",
  },
];

export function commissionsFor(period: string): readonly StubCommission[] {
  return period === PRIOR_PERIOD ? PRIOR_PERIOD_COMMISSIONS : COMMISSIONS;
}


export const FINANCIAL_EXPORT_TITLE = "Relatório financeiro";

export const FINANCIAL_EXPORT_COMMISSION_COLUMNS =
  "Data;Procedimento;Profissional;Valor cobrado;Comissão combinada;Valor creditado";

export const FINANCIAL_EXPORT_ATTENDANCE_COLUMNS = "Data;Procedimento;Profissional;Valor cobrado";

function csvMoney(amount: number | string): string {
  return Number(amount).toFixed(2).replace(".", ",");
}

function csvPercent(rate: string): string {
  return `${csvMoney(rate).replace(/,?0+$/, "")}%`;
}

function csvDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: CLINIC_SETTINGS.timezone });
}

function csvDay(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

function csvCompetence(period: string): string {
  const [year, month] = period.split("-");
  return `${month}/${year}`;
}

function csvProfessional(professionalId: string): string {
  if (!professionalId) return "Todos";

  const known = [...COMMISSION_PROFESSIONALS, PROFESSIONAL_WITHOUT_COMMISSIONS];

  return (
    known.find((professional) => professional.id === professionalId)?.name ??
    "Profissional não encontrado"
  );
}

function commissionSummaryRows(summary: StubFinancialSummary): string[][] {
  return [
    ["Faturamento bruto", csvMoney(summary.gross_revenue)],
    ["Comissões do período", csvMoney(summary.total_commissions)],
    ["Comissões pagas", csvMoney(summary.paid_commissions)],
    ["Comissões em aberto", csvMoney(summary.open_commissions)],
    ["Resultado líquido", csvMoney(summary.net_profit)],
  ];
}

function revenueSummaryRows(summary: StubFinancialSummary): string[][] {
  return [
    ["Faturamento bruto", csvMoney(summary.gross_revenue)],
    ["Resultado líquido", csvMoney(summary.net_profit)],
  ];
}

function commissionExtractRows(commissions: readonly StubCommission[]): string[][] {
  return [
    ["Extrato de comissões"],
    FINANCIAL_EXPORT_COMMISSION_COLUMNS.split(";"),
    ...commissions.map((commission) => [
      csvDate(commission.appointment_date),
      commission.procedure_name,
      commission.professional_name,
      csvMoney(commission.price),
      commission.commission_type === "percentage"
        ? csvPercent(commission.commission_value)
        : csvMoney(commission.commission_value),
      csvMoney(commission.amount),
    ]),
  ];
}

function attendanceRows(commissions: readonly StubCommission[]): string[][] {
  return [
    ["Atendimentos do período"],
    FINANCIAL_EXPORT_ATTENDANCE_COLUMNS.split(";"),
    ...commissions.map((commission) => [
      csvDate(commission.appointment_date),
      commission.procedure_name,
      commission.professional_name,
      csvMoney(commission.price),
    ]),
  ];
}

export function financialExportCsv(
  period: string,
  professionalId: string,
  withoutCommission = false,
): string {
  const summary = financialSummaryFor(period, withoutCommission, professionalId);
  const revenueOnly = withoutCommission && !hasCommissionHistory(period);
  const commissions = commissionsOf(
    withoutCommission && !revenueOnly ? commissionsWithModeOff(period) : commissionsFor(period),
    professionalId,
  );

  const rows: string[][] = [
    [FINANCIAL_EXPORT_TITLE],
    ["Competência", csvCompetence(period)],
    ["Profissional", csvProfessional(professionalId)],
    [],
    ...(revenueOnly ? revenueSummaryRows(summary) : commissionSummaryRows(summary)),
    [],
    ...(revenueOnly ? attendanceRows(commissions) : commissionExtractRows(commissions)),
    [],
    ["Faturamento por dia"],
    ["Data", "Faturamento"],
    ...revenueDailyFor(period, professionalId).map((day) => [
      csvDay(day.date),
      csvMoney(day.revenue),
    ]),
    [],
    ["Faturamento por procedimento"],
    ["Procedimento", "Faturamento", "Atendimentos"],
    ...revenueByProcedureFor(period, professionalId).map((procedure) => [
      procedure.is_deleted ? `${procedure.name} (excluído do catálogo)` : procedure.name,
      csvMoney(procedure.revenue),
      String(procedure.appointments_count),
    ]),
  ];

  return `${rows.map((cells) => cells.join(";")).join("\r\n")}\r\n`;
}

export const COMMISSION_OFF_PAID_PERIOD = "2026-06";
export const COMMISSION_OFF_PAID_AT = "2026-06-30T21:15:00.000Z";

export const COMMISSION_OFF_PAID_COMMISSIONS: readonly StubCommission[] = [
  {
    id: commissionId(80),
    appointment_date: "2026-06-09T17:00:00.000Z",
    procedure_name: "Massagem modeladora",
    professional_name: USERS.professional.name,
    price: "250.00",
    commission_type: "percentage",
    commission_value: "30",
    amount: "75.00",
    status: "paid",
  },
];

export function commissionsWithModeOff(period: string): readonly StubCommission[] {
  if (period === COMMISSION_OFF_PAID_PERIOD) return COMMISSION_OFF_PAID_COMMISSIONS;
  if (period === PRIOR_PERIOD) return PRIOR_PERIOD_COMMISSIONS;
  return [];
}

export function hasCommissionHistory(period: string): boolean {
  return commissionsWithModeOff(period).length > 0;
}

export const GROSS_REVENUE = "4200.00";

export const PRIOR_GROSS_REVENUE = "4000.00";

function clinicGrossFor(period: string): number {
  return Number(period === PRIOR_PERIOD ? PRIOR_GROSS_REVENUE : GROSS_REVENUE);
}

type StubFinancialSummary = {
  period: string;
  gross_revenue: string;
  total_commissions: string;
  paid_commissions: string;
  open_commissions: string;
  net_profit: string;
  uses_commission: boolean;
};

export function financialSummaryFor(
  period: string,
  withoutCommission = false,
  professionalId = "",
): StubFinancialSummary {
  const source = commissionsOf(
    withoutCommission ? commissionsWithModeOff(period) : commissionsFor(period),
    professionalId,
  );
  const commissions = source.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const paid = source
    .filter((item) => item.status === "paid")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const gross = professionalId
    ? commissionsOf(commissionsFor(period), professionalId).reduce(
        (sum, item) => sum + Number(item.price || 0),
        0,
      )
    : clinicGrossFor(period);

  return {
    period,
    gross_revenue: gross.toFixed(2),
    total_commissions: commissions.toFixed(2),
    paid_commissions: paid.toFixed(2),
    open_commissions: (commissions - paid).toFixed(2),
    net_profit: (gross - commissions).toFixed(2),
    uses_commission: !withoutCommission,
  };
}

// A série é montada a partir do período pedido, e não de datas literais: assim
// ela acompanha o relógio que cada teste fixa, em qualquer mês.

/** Dia do mês -> faturamento do dia. Dia fora do mapa é dia parado. */
type RevenueDays = Record<number, number>;

const REVENUE_DAYS: RevenueDays = { 3: 150, 5: 1200.5, 7: 2000, 12: 100, 18: 480, 25: 320.5, 28: 90 };

const REVENUE_DAYS_OF: Record<string, RevenueDays> = {
  [IDS.professional]: { 3: 150, 7: 2000, 18: 480 },
  [IDS.professionalSecond]: { 5: 1200.5, 12: 100, 25: 320.5, 28: 90 },
  [IDS.professionalThird]: {},
};

export function daysInPeriod(period: string): number {
  const [year, month] = period.split("-").map(Number);
  return new Date(year, month, 0).getDate();
}

/**
 * Série do mês inteiro: um item por dia, em ordem cronológica, e o dia parado
 * presente com zero. Mês sem faturamento nenhum é a série completa zerada —
 * nunca lista vazia. Id que a clínica não conhece não é erro, como no extrato:
 * devolve o mês zerado.
 */
export function revenueDailyFor(
  period: string,
  professionalId = "",
  zeroed = false,
): { date: string; revenue: number }[] {
  const days = zeroed
    ? {}
    : professionalId
      ? (REVENUE_DAYS_OF[professionalId] ?? {})
      : REVENUE_DAYS;

  return Array.from({ length: daysInPeriod(period) }, (_, index) => {
    const day = index + 1;
    return { date: `${period}-${String(day).padStart(2, "0")}`, revenue: days[day] ?? 0 };
  });
}

// A coleção já chega ordenada do backend, em ordem decrescente de faturamento,
// e sem linha de agrupamento: o corte dos maiores é decisão da tela. Período
// sem atendimento concluído devolve coleção vazia — aqui não existe linha
// zerada, ao contrário do faturamento por dia.

export type StubProcedureRevenue = {
  procedure_id: string;
  name: string;
  category: string | null;
  is_deleted: boolean;
  revenue: number;
  appointments_count: number;
};

function procedureId(index: number): string {
  return `cccccccc-cccc-4ccc-8ccc-cccccccccc${String(index).padStart(2, "0")}`;
}

const PROCEDURE_REVENUE_CATEGORY: Record<number, string | null> = {
  1: "facial",
  2: "injectable",
  3: "facial",
  4: "injectable",
  5: "body",
  6: null,
  7: "body",
  10: "facial",
  11: "facial",
  12: "facial",
};

function procedureRevenue(
  index: number,
  name: string,
  revenue: number,
  appointments = 1,
  deleted = false,
): StubProcedureRevenue {
  return {
    procedure_id: procedureId(index),
    name,
    category: PROCEDURE_REVENUE_CATEGORY[index] ?? null,
    is_deleted: deleted,
    revenue,
    appointments_count: appointments,
  };
}

/**
 * Faturamento da clínica no período corrente: sete procedimentos, mais que o
 * corte da tela, e a soma fecha com o `gross_revenue` do resumo — a mesma
 * receita apurada de dois jeitos não pode divergir.
 */
export const PROCEDURE_REVENUE: readonly StubProcedureRevenue[] = [
  procedureRevenue(1, "Peeling de diamante", 1200, 6),
  procedureRevenue(2, "Aplicação de toxina botulínica", 900, 3),
  procedureRevenue(3, "Limpeza de pele profunda", 700, 5),
  procedureRevenue(4, "Preenchimento labial com ácido hialurônico reticulado", 500, 2),
  procedureRevenue(5, "Drenagem linfática", 370, 4),
  procedureRevenue(6, "Microagulhamento", 320, 2),
  procedureRevenue(7, "Massagem modeladora", 210, 3),
];

export const PROCEDURE_REVENUE_TAIL = PROCEDURE_REVENUE.slice(5);

/**
 * Recorte por profissional. Cada lista soma o `gross_revenue` que o resumo
 * devolve para o mesmo filtro, e o profissional sem atendimento no mês fica com
 * a coleção vazia.
 */
const PROCEDURE_REVENUE_OF: Record<string, readonly StubProcedureRevenue[]> = {
  [IDS.professional]: [
    procedureRevenue(1, "Peeling de diamante", 1200, 4),
    procedureRevenue(3, "Limpeza de pele profunda", 500, 3),
    procedureRevenue(6, "Microagulhamento", 300, 2),
    procedureRevenue(5, "Drenagem linfática", 150, 1),
  ],
  [IDS.professionalSecond]: [
    procedureRevenue(2, "Aplicação de toxina botulínica", 1200.5, 3),
    procedureRevenue(1, "Peeling de diamante", 800, 2),
    procedureRevenue(4, "Preenchimento labial com ácido hialurônico reticulado", 500, 1),
    procedureRevenue(3, "Limpeza de pele profunda", 300, 2),
    procedureRevenue(7, "Massagem modeladora", 250, 2),
    procedureRevenue(5, "Drenagem linfática", 150, 1),
  ],
  [IDS.professionalThird]: [],
};

export const PRIOR_PROCEDURE_REVENUE: readonly StubProcedureRevenue[] = [
  procedureRevenue(1, "Peeling de diamante", 2500, 8),
  procedureRevenue(3, "Limpeza de pele profunda", 1100, 7),
  procedureRevenue(5, "Drenagem linfática", 400, 4),
];

/**
 * Duas linhas com o mesmo nome e ids diferentes: o procedimento excluído do
 * catálogo segue no histórico ao lado do que a clínica recriou com o mesmo
 * nome. É contrato, não anomalia, e só a linha do excluído vem marcada.
 */
export const PROCEDURE_REVENUE_SAME_NAME: readonly StubProcedureRevenue[] = [
  procedureRevenue(10, "Limpeza de pele profunda", 900, 5),
  procedureRevenue(11, "Peeling de diamante", 600, 3),
  procedureRevenue(12, "Limpeza de pele profunda", 400, 2, true),
];

/**
 * Coleção do período pedido. Id que a clínica não conhece devolve coleção
 * vazia, como no extrato — não é erro.
 */
export function revenueByProcedureFor(
  period: string,
  professionalId = "",
  empty = false,
): readonly StubProcedureRevenue[] {
  if (empty) return [];

  if (period === PRIOR_PERIOD) {
    if (!professionalId) return PRIOR_PROCEDURE_REVENUE;

    return professionalId === IDS.professional
      ? [procedureRevenue(5, "Drenagem linfática", 300, 1)]
      : [];
  }

  if (!professionalId) return PROCEDURE_REVENUE;

  return PROCEDURE_REVENUE_OF[professionalId] ?? [];
}

export type StubProfessionalRevenue = {
  professional_id: string;
  name: string;
  is_deleted: boolean;
  sessions: number;
  gross_revenue: number;
  commissions: number | null;
};

export const DISMISSED_PROFESSIONAL = {
  id: "33333333-3333-4333-8333-333333333336",
  name: "Dr. Caio E2E",
};

type ProfessionalGross = { id: string; name: string; deleted: boolean; sessions: number; gross: number };

const PROFESSIONAL_GROSS: readonly ProfessionalGross[] = [
  { id: IDS.professional, name: USERS.professional.name, deleted: false, sessions: 10, gross: 2150 },
  { id: IDS.professionalSecond, name: OTHER_PROFESSIONAL, deleted: false, sessions: 12, gross: 1600 },
  { ...DISMISSED_PROFESSIONAL, deleted: true, sessions: 3, gross: 450 },
];

const PRIOR_PROFESSIONAL_GROSS: readonly ProfessionalGross[] = [
  { id: IDS.professionalSecond, name: OTHER_PROFESSIONAL, deleted: false, sessions: 11, gross: 3200 },
  { ...DISMISSED_PROFESSIONAL, deleted: true, sessions: 4, gross: 500 },
  { id: IDS.professional, name: USERS.professional.name, deleted: false, sessions: 1, gross: 300 },
];

export function revenueByProfessionalFor(
  period: string,
  withoutCommission = false,
  empty = false,
): readonly StubProfessionalRevenue[] {
  if (empty) return [];

  const rows = period === PRIOR_PERIOD ? PRIOR_PROFESSIONAL_GROSS : PROFESSIONAL_GROSS;
  const commissions = withoutCommission ? commissionsWithModeOff(period) : commissionsFor(period);
  const revenueOnly = withoutCommission && !hasCommissionHistory(period);

  return rows.map((row) => ({
    professional_id: row.id,
    name: row.name,
    is_deleted: row.deleted,
    sessions: row.sessions,
    gross_revenue: row.gross,
    commissions: revenueOnly
      ? null
      : commissionsOf(commissions, row.id).reduce((sum, item) => sum + Number(item.amount || 0), 0),
  }));
}

export const COMMISSIONS_PAID_AT = "2026-08-31T21:15:00.000Z";

export function commissionsClosedFor(period: string): unknown {
  const closed = commissionsFor(period).filter((item) => item.status === "open");
  const total = closed.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  return {
    total_commissions: closed.length,
    total_amount: total.toFixed(2),
    professionals_count: new Set(closed.map((item) => item.professional_name)).size,
  };
}

export const UNREADABLE_COMMISSIONS: readonly StubCommission[] = [
  { ...COMMISSIONS[0], amount: "" },
];

export type StubCommissionMeta = {
  period_status?: "open" | "paid";
  paid_at?: string | null;
  total_amount?: string;
  commissions_count?: number;
  uses_commission?: boolean;
};

export function commissionsBody(
  items: readonly StubCommission[],
  period: string,
  currentPage: number,
  meta: StubCommissionMeta = {},
): unknown {
  const lastPage = Math.max(1, Math.ceil(items.length / COMMISSION_PAGE_SIZE));
  const start = (currentPage - 1) * COMMISSION_PAGE_SIZE;
  const total = items.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const page = items.slice(start, start + COMMISSION_PAGE_SIZE);
  const path = "http://localhost:8000/api/v1/commissions";
  const pageUrl = (n: number): string => `${path}?page=${n}`;

  return {
    data: page,
    links: {
      first: pageUrl(1),
      last: pageUrl(lastPage),
      prev: currentPage > 1 ? pageUrl(currentPage - 1) : null,
      next: currentPage < lastPage ? pageUrl(currentPage + 1) : null,
    },
    meta: {
      current_page: currentPage,
      from: page.length > 0 ? start + 1 : null,
      last_page: lastPage,
      links: Array.from({ length: lastPage }, (_, index) => ({
        url: pageUrl(index + 1),
        label: String(index + 1),
        page: index + 1,
        active: index + 1 === currentPage,
      })),
      path,
      per_page: COMMISSION_PAGE_SIZE,
      to: page.length > 0 ? start + page.length : null,
      total: items.length,
      period,
      total_amount: total.toFixed(2),
      commissions_count: items.length,
      period_status: "open",
      paid_at: null,
      uses_commission: true,
      ...meta,
    },
  };
}

export const PROFESSIONAL_DASHBOARD = {
  today: {
    date: "2026-08-31",
    total: 6,
    by_status: {
      pending: 1,
      confirmed: 3,
      in_progress: 1,
      completed: 1,
      cancelled: 0,
      no_show: 0,
    },
  },
  upcoming: [
    {
      id: IDS.appointmentUpcoming,
      starts_at: "2026-08-31T17:00:00.000000Z",
      ends_at: "2026-08-31T18:00:00.000000Z",
      status: "confirmed",
      client: { id: IDS.client, name: "Maria Silva" },
      procedure: { id: IDS.procedure, name: "Limpeza de pele" },
    },
  ],
  month: { period: "2026-08", procedures_completed: 42 },
};

export const CLINIC_DASHBOARD = {
  today: {
    ...PROFESSIONAL_DASHBOARD.today,
    comparison: {
      date: "2026-08-30",
      total: 4,
      by_status: {
        pending: 3,
        confirmed: 1,
        in_progress: 0,
        completed: 0,
        cancelled: 0,
        no_show: 0,
      },
      delta: 2,
      delta_percent: 50,
    },
    occupancy: {
      rate: 68,
      busy_minutes: 408,
      available_minutes: 600,
      rooms: [{ id: IDS.room, name: "Sala 1", rate: 68, busy_minutes: 408 }],
      comparison: { date: "2026-08-30", rate: 64, delta_points: 4 },
    },
    revenue: { today: 1250.5, previous: 1000, delta_percent: 25 },
  },
  month: {
    ...PROFESSIONAL_DASHBOARD.month,
    comparison: { period: "2026-07", procedures_completed: 50, delta_percent: -16 },
  },
  inactive_resources: [
    { type: "room", id: IDS.room, name: "Sala 1" },
    { type: "equipment", id: IDS.equipment, name: "Laser CO2" },
  ],
};

export const ACTIVITY_NOW = "2026-08-31T15:00:00.000Z";

export const ACTIVITY_LIMIT_MAX = 20;

type ActivityFixture = {
  id: number;
  occurredAt: string;
  actor: { kind: "system" | "client" | "staff"; name: string | null };
  action: string;
  appointmentId: string;
  startsAt: string;
  clientName: string | null;
  procedureName: string | null;
};

function activityEntry(entry: ActivityFixture): Record<string, unknown> {
  return {
    id: entry.id,
    occurred_at: entry.occurredAt,
    actor: entry.actor,
    action: entry.action,
    appointment: {
      id: entry.appointmentId,
      starts_at: entry.startsAt,
      client_name: entry.clientName,
      procedure_name: entry.procedureName,
    },
  };
}

const STAFF_ACTOR = { kind: "staff", name: "Ana Lima" } as const;
const SYSTEM_ACTOR = { kind: "system", name: null } as const;

const ACTIVITY_FIXTURES: ActivityFixture[] = [
  {
    id: 1012,
    occurredAt: "2026-08-31T14:48:00.000000Z",
    actor: STAFF_ACTOR,
    action: "confirmed",
    appointmentId: IDS.appointmentUpcoming,
    startsAt: "2026-08-31T17:00:00.000000Z",
    clientName: "Maria Silva",
    procedureName: "Limpeza de pele",
  },
  {
    id: 1011,
    occurredAt: "2026-08-31T13:55:00.000000Z",
    actor: { kind: "client", name: "Maria Silva" },
    action: "rescheduled",
    appointmentId: IDS.appointmentUpcoming,
    startsAt: "2026-08-31T17:00:00.000000Z",
    clientName: "Maria Silva",
    procedureName: "Limpeza de pele",
  },
  {
    id: 1010,
    occurredAt: "2026-08-31T12:10:00.000000Z",
    actor: STAFF_ACTOR,
    action: "checked_in",
    appointmentId: IDS.appointmentInProgress,
    startsAt: "2026-08-31T13:00:00.000000Z",
    clientName: "Maria Silva",
    procedureName: null,
  },
  {
    id: 1009,
    occurredAt: "2026-08-30T20:00:00.000000Z",
    actor: STAFF_ACTOR,
    action: "completed",
    appointmentId: IDS.appointmentCompletedRecent,
    startsAt: "2026-08-30T17:00:00.000000Z",
    clientName: null,
    procedureName: "Peeling químico",
  },
  {
    id: 1008,
    occurredAt: "2026-08-30T15:30:00.000000Z",
    actor: { kind: "staff", name: "Dra. E2E" },
    action: "cancelled",
    appointmentId: IDS.appointmentCancelled,
    startsAt: "2026-09-02T13:00:00.000000Z",
    clientName: "Joana Prado",
    procedureName: "Limpeza de pele",
  },
  {
    id: 1007,
    occurredAt: "2026-08-29T21:00:00.000000Z",
    actor: STAFF_ACTOR,
    action: "no_show",
    appointmentId: IDS.appointmentNoShow,
    startsAt: "2026-08-29T12:00:00.000000Z",
    clientName: "Beatriz Almeida",
    procedureName: "Massagem modeladora",
  },
  {
    id: 1006,
    occurredAt: "2026-08-28T18:00:00.000000Z",
    actor: SYSTEM_ACTOR,
    action: "created",
    appointmentId: IDS.appointment,
    startsAt: "2026-08-03T12:00:00.000000Z",
    clientName: "Paciente E2E",
    procedureName: "Limpeza de Pele",
  },
  {
    id: 1005,
    occurredAt: "2026-08-28T12:00:00.000000Z",
    actor: SYSTEM_ACTOR,
    action: "created",
    appointmentId: IDS.appointmentCancelled,
    startsAt: "2026-09-02T13:00:00.000000Z",
    clientName: "Joana Prado",
    procedureName: "Limpeza de pele",
  },
  {
    id: 1004,
    occurredAt: "2026-08-27T16:00:00.000000Z",
    actor: SYSTEM_ACTOR,
    action: "created",
    appointmentId: IDS.appointmentNoShow,
    startsAt: "2026-08-29T12:00:00.000000Z",
    clientName: "Beatriz Almeida",
    procedureName: "Massagem modeladora",
  },
  {
    id: 1003,
    occurredAt: "2026-08-26T14:00:00.000000Z",
    actor: SYSTEM_ACTOR,
    action: "created",
    appointmentId: IDS.appointmentCompletedRecent,
    startsAt: "2026-08-30T17:00:00.000000Z",
    clientName: null,
    procedureName: "Peeling químico",
  },
  {
    id: 1002,
    occurredAt: "2026-08-25T13:00:00.000000Z",
    actor: SYSTEM_ACTOR,
    action: "created",
    appointmentId: IDS.appointmentInProgress,
    startsAt: "2026-08-31T13:00:00.000000Z",
    clientName: "Maria Silva",
    procedureName: null,
  },
  {
    id: 1001,
    occurredAt: "2026-08-25T12:00:00.000000Z",
    actor: { kind: "client", name: "Maria Silva" },
    action: "created",
    appointmentId: IDS.appointmentUpcoming,
    startsAt: "2026-08-31T17:00:00.000000Z",
    clientName: "Maria Silva",
    procedureName: "Limpeza de pele",
  },
];

export const DASHBOARD_ACTIVITY = ACTIVITY_FIXTURES.map(activityEntry);

export const ROOM_OCCUPANCY = {
  date: "2026-08-31",
  rate: 68,
  busy_minutes: 408,
  available_minutes: 600,
  maintenance_upcoming: 1,
  rooms: [
    {
      id: IDS.room,
      name: "Sala 1",
      rate: 68,
      busy_minutes: 408,
      in_use: {
        appointment_id: IDS.appointmentInProgress,
        client_name: "Maria Silva",
        professional_name: "Dra. Ana",
        ends_at: "2026-08-31T15:00:00.000000Z",
      },
      maintenance: null,
    },
  ],
};

export const MAINTENANCE_WINDOWS = [
  {
    id: IDS.maintenanceRoom,
    resource: { type: "room", id: IDS.room, name: "Sala 1" },
    starts_at: "2030-05-25T12:00:00.000000Z",
    ends_at: "2030-05-28T22:00:00.000000Z",
    notes: "Pintura das paredes",
    created_at: "2026-08-01T12:00:00.000000Z",
  },
  {
    id: IDS.maintenanceEquipment,
    resource: { type: "equipment", id: IDS.equipment, name: "Laser CO2" },
    starts_at: "2026-01-10T12:00:00.000000Z",
    ends_at: "2026-01-12T22:00:00.000000Z",
    notes: null,
    created_at: "2026-01-01T12:00:00.000000Z",
  },
];

export const CLIENT_ALERTS = [
  {
    id: IDS.alertAllergy,
    type: "allergy",
    label: "Alergia",
    description: "Lidocaína",
    created_at: "2026-08-01T12:00:00.000000Z",
  },
  {
    id: IDS.alertCaution,
    type: "caution",
    label: "Atenção",
    description: "Pele sensível a ácidos",
    created_at: "2026-08-02T12:00:00.000000Z",
  },
];

export const AUTH_SESSIONS = [
  {
    id: "5f1c0e2a9b7d4c3e8a6f1b2d0c9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a",
    name: "Chrome no Linux",
    current: true,
    created_at: "2026-08-30T12:00:00.000000Z",
    expires_at: "2026-09-29T12:00:00.000000Z",
  },
  {
    id: "7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a5f1c0e2a9b7d4c3e8a6f1b2d0c9e8f",
    name: "Safari no iPhone",
    current: false,
    created_at: "2026-08-20T12:00:00.000000Z",
    expires_at: "2026-09-19T12:00:00.000000Z",
  },
];

export const CLIENT_NOTES = [
  {
    id: IDS.noteOwn,
    content: "Paciente relatou melhora da sensibilidade após a segunda sessão.",
    author_id: IDS.userProfessional,
    author_name: "Profissional E2E",
    created_at: "2026-08-10T13:00:00.000000Z",
    updated_at: "2026-08-10T13:00:00.000000Z",
  },
  {
    id: IDS.noteOther,
    content: "Evitar ácidos até a próxima avaliação.",
    author_id: IDS.userAdmin,
    author_name: "Admin E2E",
    created_at: "2026-08-01T13:00:00.000000Z",
    updated_at: "2026-08-02T09:00:00.000000Z",
  },
];

export const CLIENT_DOCUMENTS = [
  {
    id: IDS.documentConsent,
    name: "Termo de consentimento assinado",
    category: "consent",
    category_label: "Termo de consentimento",
    mime_type: "application/pdf",
    size: 245760,
    url: "http://localhost/storage/documents/termo.pdf?signature=e2e",
    uploaded_by: { id: IDS.userAdmin, name: "Admin E2E" },
    created_at: "2026-08-05T13:00:00.000000Z",
  },
  {
    id: IDS.documentExam,
    name: "Hemograma de julho",
    category: "exam",
    category_label: "Exame",
    mime_type: "application/pdf",
    size: 102400,
    url: "http://localhost/storage/documents/hemograma.pdf?signature=e2e",
    uploaded_by: { id: IDS.userProfessional, name: "Profissional E2E" },
    created_at: "2026-08-04T13:00:00.000000Z",
  },
];

export const CLIENT_ALERT_LABELS: Record<string, string> = {
  allergy: "Alergia",
  caution: "Atenção",
};

export const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  consent: "Termo de consentimento",
  exam: "Exame",
  prescription: "Receita",
  other: "Outro",
};

export const AGE_BANDS = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"] as const;

const CLIENT_AGE_BAND = "35-44";

const RECOMMENDATION_SNAPSHOT = {
  feature_date: "2026-09-27",
  feature_version: "v2",
  model_version: "age-band-popularity-0.1.0",
} as const;

const PROPENSITY_PROCEDURES = [
  { procedure_id: IDS.procedure, procedure_name: "Limpeza de Pele" },
  { procedure_id: IDS.procedureSecond, procedure_name: "Massagem Relaxante" },
  { procedure_id: IDS.procedureThird, procedure_name: "Drenagem Linfática" },
];

const COHORT_SHARES: Record<string, readonly number[]> = {
  "18-24": [38.5, 21.2, 9.6],
  "25-34": [42.3, 30.8, 15.4],
  "35-44": [47.1, 35.3, 23.5],
  "45-54": [36.4, 40.9, 27.3],
  "55-64": [25, 45, 30],
  "65+": [18.2, 54.5, 36.4],
  geral: [40, 34.3, 20],
};

const COHORT_SIZES: Record<string, number> = {
  "18-24": 52,
  "25-34": 52,
  "35-44": 34,
  "45-54": 22,
  "55-64": 20,
  "65+": 11,
  geral: 191,
};

function cohortRecommendations(cohort: string) {
  const sampleSize = COHORT_SIZES[cohort];
  const population =
    cohort === "geral" ? `das ${sampleSize} pacientes desta clínica` : `das ${sampleSize} pacientes de ${cohort} anos nesta clínica`;

  return PROPENSITY_PROCEDURES.map((procedure, index) => {
    const share = COHORT_SHARES[cohort][index];

    return {
      ...procedure,
      propensity_score: Math.round(share * 100) / 10_000,
      evidence: {
        share_percent: share,
        sample_size: sampleSize,
        summary: `${share.toFixed(1)}% ${population} realizaram ${procedure.procedure_name}.`,
      },
    };
  }).sort((a, b) => b.propensity_score - a.propensity_score);
}

export function ageBandRecommendationFor(band: string, fault: Fault | null) {
  return {
    age_band: band,
    ...RECOMMENDATION_SNAPSHOT,
    low_confidence: fault === "propensity-low-confidence",
    recommendations: fault === "propensity-empty" ? [] : cohortRecommendations(band),
  };
}

// A faixa por paciente vem do snapshot do serviço de ML, não do birth_date do
// cadastro: todas as pacientes conhecidas caem em CLIENT_AGE_BAND, e os casos
// de idade (sem idade, abaixo da mínima, faixa sem amostra) só existem pela falha pedida.
export function clientRecommendationFor(clientId: string, fault: Fault | null) {
  const fallsBackToClinic =
    fault === "propensity-missing-age" || fault === "propensity-low-confidence";
  const belowMinimumAge = fault === "propensity-below-minimum-age";
  const servedBand = fallsBackToClinic || belowMinimumAge ? null : CLIENT_AGE_BAND;

  return {
    client_id: clientId,
    ...RECOMMENDATION_SNAPSHOT,
    age_band: servedBand,
    missing_age: fault === "propensity-missing-age",
    below_minimum_age: belowMinimumAge,
    low_confidence: fallsBackToClinic,
    recommendations:
      belowMinimumAge || fault === "propensity-empty"
        ? []
        : cohortRecommendations(servedBand ?? "geral"),
  };
}
