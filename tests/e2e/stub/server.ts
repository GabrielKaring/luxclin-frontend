import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { Professional, ProfessionalAbsence } from "@/shared/types/professional";
import { PASSWORD_MESSAGES, passwordSchema } from "@/shared/lib/password";
import {
  ADDENDUM_ON_CREATE,
  APPOINTMENTS,
  AUTH_SESSIONS,
  CLIENT_ALERTS,
  CLIENT_ALERT_LABELS,
  CLIENT_DOCUMENTS,
  CLIENT_NOTES,
  DOCUMENT_CATEGORY_LABELS,
  MAINTENANCE_WINDOWS,
  PROCEDURE_CATEGORY_LABELS,
  ROOM_OCCUPANCY,
  ACTIVITY_LIMIT_MAX,
  AGE_BANDS,
  ageBandRecommendationFor,
  clientRecommendationFor,
  APPOINTMENTS_IN_REVIEW,
  APPOINTMENT_STATES,
  AVAILABILITY,
  CLIENTS,
  CLIENT_APPOINTMENTS,
  CLIENT_LIST_ITEMS,
  CLIENT_SUMMARY,
  CLINIC_DASHBOARD,
  CLINIC_ID,
  CLINIC_OFFSET,
  CLINIC_PRODUCT_VOCABULARY,
  CLINIC_SETTINGS,
  CLINIC_TIMEZONE,
  CLINIC_TIMEZONE_EQUIVALENT,
  CLINIC_TIMEZONE_UNKNOWN,
  COMMISSIONS_PAID_AT,
  COMMISSION_OFF_PAID_AT,
  COMMISSION_PROFESSIONALS,
  COMMISSION_OFF_PAID_PERIOD,
  DASHBOARD_ACTIVITY,
  EQUIPMENT,
  IDS,
  INVITE_TOKEN,
  EMAIL_CHANGE_CONFIRMED_EMAIL,
  EMAIL_CHANGE_FAILURES,
  EMAIL_CHANGE_THROTTLE_WAIT_SECONDS,
  EMAIL_CHANGE_TOKENS,
  LOCKED_ACCOUNT_EMAIL,
  LOGIN_CREDENTIALS,
  lockedThenThrottledWaitFrom,
  throttledWaitFrom,
  rawLoginRetryAfterFrom,
  MEDICAL_RECORD,
  MEDICAL_RECORD_PDF,
  MATRIX_ROLES,
  PERMISSION_MATRIX,
  PORTAL_APPOINTMENTS,
  PORTAL_AVAILABILITY,
  PORTAL_AVAILABILITY_DATE,
  PORTAL_NOW,
  PORTAL_PROCEDURES,
  PORTAL_PROFILE,
  PORTAL_TAKEN_SLOT,
  PRIVACY_EXPORT,
  PRIVACY_REQUESTS,
  PRIVACY_REQUEST_IDS,
  PROCEDURES,
  PROCEDURE_CATALOG,
  PROFESSIONALS,
  PROFESSIONALS_ROSTER,
  PROFESSIONAL_DASHBOARD,
  ROSTER_APPOINTMENTS,
  RECORD_BY_APPOINTMENT,
  RECORD_STATES,
  ROLE_PERMISSIONS,
  ROOMS,
  SEED_PASSWORD,
  STAFF,
  TEAM,
  TEAM_WITH_REVIEW,
  TIMELINE,
  UNREADABLE_COMMISSIONS,
  USERS,
  accessTokenFor,
  appointmentWithStatus,
  cancelledAppointment,
  commissionsBody,
  commissionsClosedFor,
  commissionsFor,
  commissionsOf,
  commissionsWithModeOff,
  currentDate,
  currentPeriod,
  financialExportCsv,
  financialSummaryFor,
  ownCommissions,
  comparisonSessionFor,
  faultFromAuthHeader,
  permissionsFromAuthHeader,
  permissionsOfRoles,
  INVITE_NEXT_STEP,
  INVITE_THROTTLE_WAIT_SECONDS,
  ONBOARDING_CONFLICT_MESSAGES,
  onboardingAccessToken,
  onboardingRenewalFrom,
  onboardingSessionFrom,
  inviteOutcomeFrom,
  RATE_LIMITED_EMAIL,
  refreshDelayFrom,
  refreshShapeFrom,
  refreshStatusFrom,
  refreshTagFrom,
  refreshTokenFor,
  renewsIntoStale,
  revenueByProcedureFor,
  revenueByProfessionalFor,
  revenueDailyFor,
  roleFromAuthHeader,
  roleFromRefreshToken,
  UNRECOGNIZED_ACCESS_TOKEN,
  type Fault,
  type OnboardingConflict,
  type OnboardingSession,
  type RefreshShape,
  type Role,
} from "./fixtures";


const PORT = Number(process.env.STUB_PORT ?? 8788);

const CLIENTS_ATTENDED_BY_PROFESSIONAL = new Set<string>([IDS.client]);

type Ctx = {
  role: Role | null;
  fault: Fault | null;
  permissions: string[] | null;
  onboarding: OnboardingSession | null;
  body: unknown;
  search: URLSearchParams;
  path: string;
  headers: IncomingHttpHeaders;
};

type Handler = (ctx: Ctx, res: ServerResponse) => void;

function send(res: ServerResponse, status: number, body?: unknown): void {
  if (body === undefined) {
    res.writeHead(status);
    res.end();
    return;
  }
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function ok(res: ServerResponse, data: unknown, status = 200): void {
  send(res, status, { data });
}

function raw(res: ServerResponse, body: unknown, status = 200): void {
  send(res, status, body);
}

function csvFile(res: ServerResponse, filename: string, body: string): void {
  res.writeHead(200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename=${filename}`,
  });
  res.end(Buffer.from(`\uFEFF${body}`, "utf8"));
}

function pdfFile(res: ServerResponse, filename: string, body: string): void {
  res.writeHead(200, {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename=${filename}`,
  });
  res.end(Buffer.from(body, "latin1"));
}

function slugOf(name: string): string {
  return name
    .normalize("NFD")
    .replaceAll(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
}


function paginated(res: ServerResponse, items: readonly unknown[]): void {
  send(res, 200, {
    data: items,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: items.length || 15,
      total: items.length,
    },
  });
}

function laravelCollection(res: ServerResponse, items: readonly unknown[], resource: string): void {
  const path = `http://localhost:8000/api/v1/${resource}`;
  const firstPage = `${path}?page=1`;

  send(res, 200, {
    data: items,
    links: { first: firstPage, last: firstPage, prev: null, next: null },
    meta: {
      current_page: 1,
      from: items.length > 0 ? 1 : null,
      last_page: 1,
      links: [{ url: firstPage, label: "1", page: 1, active: true }],
      path,
      per_page: items.length || 15,
      to: items.length > 0 ? items.length : null,
      total: items.length,
    },
  });
}

function paginatedSlice(
  res: ServerResponse,
  items: readonly unknown[],
  search: URLSearchParams,
  maxPerPage = 20,
): void {
  const positive = (value: string | null): number | null => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 1 ? Math.trunc(parsed) : null;
  };

  const perPage = Math.min(positive(search.get("per_page")) ?? (items.length || 15), maxPerPage);
  const lastPage = Math.max(1, Math.ceil(items.length / perPage));
  const currentPage = positive(search.get("page")) ?? 1;
  const start = (currentPage - 1) * perPage;

  send(res, 200, {
    data: items.slice(start, start + perPage),
    meta: {
      current_page: currentPage,
      last_page: lastPage,
      per_page: perPage,
      total: items.length,
    },
  });
}

function fail(
  res: ServerResponse,
  status: number,
  code: string,
  message: string,
  details: Record<string, string[] | string> = {},
): void {
  const body: Record<string, unknown> = { error: true, code, message };
  if (Object.keys(details).length > 0) body.details = details;

  send(res, status, body);
}

function created<T extends object>(base: T, body: unknown): T {
  const sent = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const known = Object.keys(base).filter((field) => Object.hasOwn(sent, field));

  return { ...base, ...Object.fromEntries(known.map((field) => [field, sent[field]])) };
}

function requireFields(fields: readonly string[], handler: Handler): Handler {
  return (ctx, res) => {
    const body = (ctx.body ?? {}) as Record<string, unknown>;
    const missing = fields.filter((field) => {
      const value = body[field];
      return value === undefined || value === null || value === "";
    });

    if (missing.length === 0) return handler(ctx, res);

    return fail(
      res,
      422,
      "VALIDATION_ERROR",
      "Os dados fornecidos são inválidos.",
      Object.fromEntries(missing.map((field) => [field, ["O campo é obrigatório."]])),
    );
  };
}

function authenticated(handler: Handler): Handler {
  return (ctx, res) =>
    ctx.role ? handler(ctx, res) : fail(res, 401, "UNAUTHENTICATED", "Não autenticado.");
}

function guard(allowed: readonly Role[], handler: Handler): Handler {
  return (ctx, res) => {
    if (!ctx.role) return fail(res, 401, "UNAUTHENTICATED", "Não autenticado.");
    if (!allowed.includes(ctx.role)) return fail(res, 403, "FORBIDDEN", "Acesso negado.");
    return handler(ctx, res);
  };
}

function segment(path: string, at: number): string {
  return path.split("/").at(at) ?? "";
}

function notFound(res: ServerResponse): void {
  fail(res, 404, "NOT_FOUND", "Recurso não encontrado.");
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

const INTEGER = /^-?\d+$/;

const DEFAULT_ACTIVITY_LIMIT = 10;

function isProfessionalId(value: string): boolean {
  return value === "" || UUID.test(value);
}

function isPeriod(value: string): boolean {
  return value === "" || PERIOD.test(value);
}

const ONBOARDING_DONE_STEP = "completed";

const REQUIRED_CLINIC_FIELDS = [
  "legal_name",
  "phone",
  "zip_code",
  "street",
  "number",
  "district",
  "city",
  "state",
] as const;

const HALF_HOUR = /^([01]\d|2[0-3]):(00|30)$/;

const TIMEZONE_VALUES: readonly string[] = [
  "America/Sao_Paulo",
  "America/Fortaleza",
  "America/Manaus",
  "America/Cuiaba",
  "America/Rio_Branco",
  "America/Noronha",
];

function invalid(res: ServerResponse, details: Record<string, string[]>): void {
  fail(res, 422, "VALIDATION_ERROR", "Os dados fornecidos são inválidos.", details);
}

type StubNote = {
  id: string;
  content: string;
  author_id: string;
  author_name: string;
  created_at: string;
  updated_at: string;
};

function canEditNote(note: StubNote, role: Role | null): boolean {
  if (!role) return false;

  return note.author_id === USERS[role].id || role === "owner" || role === "admin";
}

function presentNote(note: StubNote, role: Role | null): Record<string, unknown> {
  return {
    id: note.id,
    content: note.content,
    author: { id: note.author_id, name: note.author_name },
    can_edit: canEditNote(note, role),
    created_at: note.created_at,
    updated_at: note.updated_at,
  };
}

function noteContent(body: unknown): string | Record<string, string[]> {
  const content = (body as { content?: unknown } | undefined)?.content;
  const trimmed = typeof content === "string" ? content.trim() : "";
  if (!trimmed) return { content: ["Escreva a anotação."] };
  if (trimmed.length > 5000) return { content: ["A anotação pode ter no máximo 5000 caracteres."] };

  return trimmed;
}

function canDeleteDocument(document: (typeof CLIENT_DOCUMENTS)[number], role: Role | null): boolean {
  if (!role) return false;

  return document.uploaded_by?.id === USERS[role].id || role === "owner" || role === "admin";
}

type AlertInput = { type: string; description: string };

function alertInput(body: unknown): AlertInput | { details: Record<string, string[]> } {
  const sent = (body ?? {}) as { type?: unknown; description?: unknown };
  const description = typeof sent.description === "string" ? sent.description.trim() : "";
  const details: Record<string, string[]> = {};
  if (typeof sent.type !== "string" || !CLIENT_ALERT_LABELS[sent.type]) {
    details.type = ["O tipo do alerta deve ser allergy ou caution."];
  }
  if (!description) details.description = ["O campo descrição é obrigatório."];
  else if (description.length > 255) {
    details.description = ["O campo descrição não pode ter mais de 255 caracteres."];
  }
  if (Object.keys(details).length > 0) return { details };

  return { type: String(sent.type), description };
}

function presentAlert(id: string, input: AlertInput, createdAt: string) {
  return { id, ...input, label: CLIENT_ALERT_LABELS[input.type], created_at: createdAt };
}

function saveProcedure(res: ServerResponse, body: unknown, status: number, id?: string): void {
  const sent = (body ?? {}) as { category?: unknown };
  const category = sent.category === undefined || sent.category === "" ? null : sent.category;
  if (
    category !== null &&
    (typeof category !== "string" || !Object.hasOwn(PROCEDURE_CATEGORY_LABELS, category))
  ) {
    return invalid(res, { category: ["O valor do campo categoria é inválido."] });
  }

  ok(
    res,
    {
      ...created(PROCEDURES[0], body),
      ...(id ? { id } : {}),
      category,
      category_label: category === null ? null : PROCEDURE_CATEGORY_LABELS[category],
    },
    status,
  );
}

function canAddPhotos(status: string, role: Role | null): boolean {
  if (!role || status === "finalized") return false;

  return role === "owner" || role === "admin";
}

function invalidProfessional(res: ServerResponse): void {
  invalid(res, { professional_id: ["O campo professional id deve ser um UUID válido."] });
}

const KNOWN_PROFESSIONALS: readonly Professional[] = [...PROFESSIONALS_ROSTER, ...TEAM_WITH_REVIEW];

const CREATED_PROFESSIONAL_ID = "33333333-3333-4333-8333-3333333333c1";

type ProfessionalForm = {
  name?: string;
  email?: string;
  job_title?: string;
  council_registration?: string | null;
  procedure_ids?: unknown;
  is_active?: boolean;
};

function professionalFormErrors(sent: ProfessionalForm, checkEmail: boolean): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  if (checkEmail && KNOWN_PROFESSIONALS.some((person) => person.email === sent.email)) {
    errors.email = ["E-mail já está em uso."];
  }
  const ids = Array.isArray(sent.procedure_ids) ? sent.procedure_ids : [];
  ids.forEach((id, index) => {
    if (!PROCEDURE_CATALOG.some((procedure) => procedure.id === id && procedure.is_active)) {
      errors[`procedure_ids.${index}`] = ["Procedimento não encontrado ou inativo."];
    }
  });
  return errors;
}

function linkedProfile(sent: ProfessionalForm): Pick<Professional, "procedure_ids" | "specialties"> {
  const ids = Array.isArray(sent.procedure_ids) ? (sent.procedure_ids as string[]) : [];
  const categories = new Set(
    PROCEDURE_CATALOG.filter((procedure) => ids.includes(procedure.id)).map((procedure) => procedure.category),
  );
  const specialties = Object.entries(PROCEDURE_CATEGORY_LABELS)
    .filter(([value]) => categories.has(value))
    .map(([value, label]) => ({ value, label }) as Professional["specialties"][number]);

  return { procedure_ids: ids, specialties };
}

function saveProfessional(
  res: ServerResponse,
  sent: ProfessionalForm,
  base: Professional,
  status: number,
): void {
  const errors = professionalFormErrors(sent, status === 201);
  if (Object.keys(errors).length > 0) return invalid(res, errors);

  ok(
    res,
    {
      ...base,
      name: sent.name ?? base.name,
      job_title: sent.job_title ?? null,
      council_registration: sent.council_registration || null,
      ...linkedProfile(sent),
    },
    status,
  );
}

function changeActive(res: ServerResponse, target: Professional, isActive: boolean): void {
  ok(res, {
    ...target,
    is_active: isActive,
    flagged_for_review: isActive ? 0 : target.upcoming_appointments_count,
  });
}

const CREATED_ABSENCE_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbc1";

const CLINIC_WALL_TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

const APPOINTMENTS_BLOCKING_ABSENCES: readonly Record<string, unknown>[] = [
  ...APPOINTMENTS,
  ...ROSTER_APPOINTMENTS,
];

type AbsenceForm = { starts_at?: unknown; ends_at?: unknown; reason?: unknown };

// Sem estado: o que POST, PUT e DELETE gravam não volta no GET nem no current_absence da equipe, e o
// DELETE não devolve 404 para ausência já excluída. A spec que precisa disso reflete por page.route.
function pendingAbsences(professional: Professional): ProfessionalAbsence[] {
  return [professional.current_absence, professional.next_absence].filter(
    (absence): absence is ProfessionalAbsence => absence !== null,
  );
}

function overlaps(range: { starts_at?: unknown; ends_at?: unknown }, from: string, to: string): boolean {
  return Date.parse(String(range.starts_at)) < Date.parse(to) && Date.parse(String(range.ends_at)) > Date.parse(from);
}

function saveAbsence(
  res: ServerResponse,
  professional: Professional,
  sent: AbsenceForm,
  absenceId: string,
  status: number,
): void {
  const errors: Record<string, string[]> = {};
  if (typeof sent.starts_at !== "string" || !CLINIC_WALL_TIME.test(sent.starts_at)) {
    errors.starts_at = ["Informe uma data válida para o início da ausência."];
  }
  if (typeof sent.ends_at !== "string" || !CLINIC_WALL_TIME.test(sent.ends_at)) {
    errors.ends_at = ["Informe uma data válida para o fim da ausência."];
  }
  if (Object.keys(errors).length > 0) return invalid(res, errors);

  const startsAt = clinicInstant(String(sent.starts_at).replace(" ", "T"));
  const endsAt = clinicInstant(String(sent.ends_at).replace(" ", "T"));

  const clashing = pendingAbsences(professional).some(
    (absence) => absence.id !== absenceId && overlaps(absence, startsAt, endsAt),
  );
  if (clashing) return invalid(res, { starts_at: ["O profissional já tem uma ausência nesse período."] });

  const appointmentsCount = APPOINTMENTS_BLOCKING_ABSENCES.filter(
    (appointment) => appointment.professional_id === professional.id && overlaps(appointment, startsAt, endsAt),
  ).length;
  if (appointmentsCount > 0) {
    return send(res, 409, {
      error: true,
      code: "RESOURCE_CONFLICT",
      message: "O profissional tem agendamentos pendentes ou confirmados no período da ausência.",
      conflict: "appointments",
      suggestions: [],
      appointments_count: appointmentsCount,
    });
  }

  const reason = typeof sent.reason === "string" && sent.reason !== "" ? sent.reason : null;
  ok(res, { id: absenceId, starts_at: startsAt, ends_at: endsAt, reason }, status);
}

function weakPassword(password: string, confirmation: string | undefined): string | null {
  if (password !== confirmation) return "The password field confirmation does not match.";

  const parsed = passwordSchema.safeParse(password);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? PASSWORD_MESSAGES.min);
}

function invalidPeriod(res: ServerResponse): void {
  invalid(res, { period: ["O período deve estar no formato YYYY-MM (ex.: 2026-05)."] });
}

type StubRange = { starts_at: string; ends_at: string | null };

function overlapsRange(appointment: StubRange, from: string, to: string): boolean {
  const startDay = appointment.starts_at.slice(0, 10);
  const endDay = (appointment.ends_at ?? appointment.starts_at).slice(0, 10);
  return startDay <= to && endDay >= from;
}

const EXPLICIT_OFFSET = /(Z|[+-]\d{2}:\d{2})$/i;

function clinicInstant(value: string): string {
  return new Date(EXPLICIT_OFFSET.test(value) ? value : `${value}${CLINIC_OFFSET}`).toISOString();
}

const REVIEWABLE_STATUSES = ["pending", "confirmed"];

function flaggedUnderRoomMaintenance(
  appointments: readonly Record<string, unknown>[],
  roomId: string,
  startsAt: string,
  endsAt: string,
): number {
  const from = Date.parse(startsAt);
  const to = Date.parse(endsAt);

  return appointments.filter(
    (appointment) =>
      appointment.room_id === roomId &&
      REVIEWABLE_STATUSES.includes(String(appointment.status)) &&
      Date.parse(String(appointment.starts_at)) < to &&
      Date.parse(String(appointment.ends_at)) > from,
  ).length;
}

const PORTAL_MAX_PER_PAGE = 50;

const PORTAL_CANCEL_WINDOW_HOURS = 24;

const PORTAL_CANCELLABLE_STATUSES = ["pending", "confirmed"];

const PORTAL_STATUSES = [
  "pending",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
  "no_show",
];

type PortalAppointmentFixture = (typeof PORTAL_APPOINTMENTS)[number];

function portalNow(): number {
  return new Date(PORTAL_NOW).getTime();
}

function startsAt(appointment: PortalAppointmentFixture): number {
  return new Date(appointment.starts_at).getTime();
}

function isPortalPerPage(value: string): boolean {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed >= 1 && parsed <= PORTAL_MAX_PER_PAGE;
}

function portalScoped(scope: string | null): PortalAppointmentFixture[] {
  const now = portalNow();
  const descending = [...PORTAL_APPOINTMENTS].sort((a, b) => startsAt(b) - startsAt(a));

  if (scope === "upcoming") {
    return descending.filter((item) => startsAt(item) >= now).reverse();
  }

  if (scope === "past") {
    return descending.filter((item) => startsAt(item) < now);
  }

  return descending;
}

const ISO_OFFSET = /([+-]\d{2}):(\d{2})$/;

function portalEndsAt(startsAt: string, durationMinutes: number): string {
  const ends = new Date(new Date(startsAt).getTime() + durationMinutes * 60_000);
  const offset = ISO_OFFSET.exec(startsAt);

  if (!offset) return ends.toISOString();

  const sign = offset[1].startsWith("-") ? -1 : 1;
  const offsetMinutes = sign * (Math.abs(Number(offset[1])) * 60 + Number(offset[2]));
  const shifted = new Date(ends.getTime() + offsetMinutes * 60_000);

  return shifted.toISOString().replace(/\.\d{3}Z$/, `${offset[1]}:${offset[2]}`);
}

function portalProfessional(id: string): { id: string; name: string } {
  const slot = PORTAL_AVAILABILITY.find((item) => item.professional.id === id);

  return slot ? slot.professional : { id, name: "Dra. E2E" };
}

function portalFiltered(
  items: PortalAppointmentFixture[],
  status: string | null,
  procedureId: string | null = null,
): PortalAppointmentFixture[] {
  return items
    .filter((item) => !status || item.status === status)
    .filter((item) => !procedureId || item.procedure.id === procedureId);
}

function portalPaginated(
  res: ServerResponse,
  items: readonly unknown[],
  search: URLSearchParams,
): void {
  const requested = Number(search.get("per_page"));
  const perPage = Number.isFinite(requested) && requested >= 1 ? Math.trunc(requested) : 15;
  const page = Math.max(1, Math.trunc(Number(search.get("page")) || 1));
  const start = (page - 1) * perPage;

  const lastPage = Math.max(1, Math.ceil(items.length / perPage));
  const slice = items.slice(start, start + perPage);
  const path = "http://localhost:8000/api/v1/portal/appointments";
  const pageUrl = (n: number): string => `${path}?page=${n}`;

  return ok(res, {
    current_page: page,
    data: slice,
    first_page_url: pageUrl(1),
    from: slice.length > 0 ? start + 1 : null,
    last_page: lastPage,
    last_page_url: pageUrl(lastPage),
    links: Array.from({ length: lastPage }, (_, index) => ({
      url: pageUrl(index + 1),
      label: String(index + 1),
      page: index + 1,
      active: index + 1 === page,
    })),
    next_page_url: page < lastPage ? pageUrl(page + 1) : null,
    path,
    per_page: perPage,
    prev_page_url: page > 1 ? pageUrl(page - 1) : null,
    to: slice.length > 0 ? start + slice.length : null,
    total: items.length,
  });
}

function invalidField(res: ServerResponse, field: string, reason: string): void {
  fail(res, 422, "VALIDATION_ERROR", "Os dados fornecidos são inválidos.", { [field]: [reason] });
}

function invalidStatus(res: ServerResponse, reason: string): void {
  invalidField(res, "status", reason);
}

function sessionPayload(accessToken: string, refreshToken: string): Record<string, unknown> {
  return {
    token_type: "Bearer",
    expires_in: 3600,
    access_token: accessToken,
    refresh_token: refreshToken,
    refresh_token_expires_in: 604800,
  };
}

function conflict(res: ServerResponse, message: string): void {
  send(res, 409, { error: true, code: "RESOURCE_CONFLICT", message, suggestions: [] });
}

function immutableRecord(res: ServerResponse): void {
  conflict(res, "Prontuário finalizado é imutável; adicione um adendo.");
}

const logoutCalls: string[] = [];

const loginForwardedFor: { email: string; forwardedFor: string | null }[] = [];

const lockedLoginAttempts = new Map<string, number>();

const refreshCalls: string[] = [];

const onboardingSessionCalls: string[] = [];

const onboardingSteps = new Map<string, string>();

const savedRolePermissions = new Map<string, Record<string, string[]>>();

const pendingEmails = new Map<string, string>();

const revokedSessions = new Set<string>();

function sessionKey(headers: IncomingHttpHeaders): string {
  return (headers["authorization"] ?? "").replace(/^Bearer\s+/i, "");
}

function permissionsOfSession(
  headers: IncomingHttpHeaders,
  roles: readonly string[],
  fromToken: string[] | null,
): string[] {
  const saved = savedRolePermissions.get(sessionKey(headers));
  if (!saved) return fromToken ?? permissionsOfRoles(roles);

  return [...new Set(roles.flatMap((role) => saved[role] ?? ROLE_PERMISSIONS[role] ?? []))];
}

function managesTeam(handler: Handler): Handler {
  return (ctx, res) => {
    if (!ctx.role) return fail(res, 401, "UNAUTHENTICATED", "Não autenticado.");
    const granted = permissionsOfSession(ctx.headers, USERS[ctx.role].roles, ctx.permissions);
    if (!granted.includes("settings.manage-team")) {
      return fail(res, 403, "FORBIDDEN", "Acesso negado.");
    }
    return handler(ctx, res);
  };
}

const MATRIX_KEYS = new Set<string>(
  PERMISSION_MATRIX.modules.flatMap((module) => module.permissions.map(({ key }) => key)),
);

function invalidRolePermissions(permissions: readonly string[]): Record<string, string[]> {
  const details: Record<string, string[]> = {};

  permissions.forEach((key, index) => {
    if (permissions.indexOf(key) !== permissions.lastIndexOf(key)) {
      details[`permissions.${index}`] = [`O campo permissions.${index} tem um valor repetido.`];
    } else if (!MATRIX_KEYS.has(key)) {
      details[`permissions.${index}`] = [
        "A permissão informada não faz parte da matriz de permissões da equipe.",
      ];
    }
  });

  return details;
}

const updateRolePermissions = managesTeam(({ body, headers, path }, res) => {
  const name = segment(path, -1);
  const { permissions = [] } = (body ?? {}) as { permissions?: string[] };

  const details = invalidRolePermissions(permissions);
  if (Object.keys(details).length > 0) return invalid(res, details);
  if (name === "owner") return fail(res, 403, "FORBIDDEN", "Acesso negado.");

  const key = sessionKey(headers);
  savedRolePermissions.set(key, { ...savedRolePermissions.get(key), [name]: permissions });

  return ok(res, { name, editable: true, permissions });
});

function advanceOnboarding(
  res: ServerResponse,
  session: OnboardingSession | null,
  step: string,
): void {
  if (session?.conflict) return refuseWithConflict(res, session.tag, session.conflict);
  if (session) onboardingSteps.set(session.tag, step);
  return ok(res, { step, completed: step === "completed" });
}

/**
 * Recusa a gravação com o 409 do backend. No conflito de passo o cadastro está
 * noutro ponto, então o passo real passa a valer a partir daqui — é o que o
 * `/me` responde na releitura que a tela faz.
 */
function refuseWithConflict(
  res: ServerResponse,
  tag: string,
  { conflict, realStep }: OnboardingConflict,
): void {
  if (conflict === "onboarding_step" && realStep) onboardingSteps.set(tag, realStep);

  return send(res, 409, {
    error: true,
    code: "RESOURCE_CONFLICT",
    message: ONBOARDING_CONFLICT_MESSAGES[conflict] ?? "Conflito no cadastro.",
    conflict,
    suggestions: [],
  });
}

function refreshWithShape(res: ServerResponse, shape: RefreshShape): void {
  const tokens = {
    access_token: accessTokenFor("admin"),
    refresh_token: refreshTokenFor("admin"),
  };

  switch (shape) {
    case "envelope":
      return ok(res, tokens);
    case "root":
      return raw(res, tokens);
    case "data-null-root":
      return raw(res, { data: null, ...tokens });
    case "data-string":
      return raw(res, { data: "sessão renovada" });
    case "data-array":
      return raw(res, { data: [] });
    case "body-null":
      return raw(res, null);
    case "scalar":
      return raw(res, 42);
    case "only-access":
      return ok(res, { access_token: tokens.access_token });
    case "only-refresh":
      return ok(res, { refresh_token: tokens.refresh_token });
    case "unreadable-body":
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end("<html>Bad Gateway</html>");
      return;
    // Conexão derrubada sem resposta: é o backend fora do ar visto de dentro do
    // fetch, o único jeito de exercitar a falha de rede sem parar o stub.
    case "aborted-connection":
      res.destroy();
      return;
    case "no-response":
      return;
  }
}

const SCHEDULING: readonly Role[] = ["admin", "owner", "receptionist"];
const SCHEDULING_OR_PROFESSIONAL: readonly Role[] = [...SCHEDULING, "professional"];
const COMMISSION_VIEWERS: readonly Role[] = ["admin", "owner", "professional"];

/** `financial.view-reports`: a visão consolidada da clínica é só da gestão. */
const FINANCIAL_MANAGERS: readonly Role[] = ["admin", "owner"];

/** `dashboard.view-clinic`: os indicadores operacionais da clínica. */
const CLINIC_MANAGERS: readonly Role[] = ["admin", "owner", "receptionist"];

const PRIVACY_MANAGERS: readonly Role[] = ["admin", "owner"];

const MEDICAL_RECORD_VIEWERS: readonly Role[] = ["admin", "owner", "professional"];

const routes: Record<string, Handler> = {
  "GET /health": (_ctx, res) => send(res, 200, { status: "ok" }),

  "POST /api/v1/auth/login": ({ body, headers }, res) => {
    const { email, password } = (body ?? {}) as { email?: string; password?: string };

    loginForwardedFor.push({
      email: email ?? "",
      forwardedFor: (headers["x-forwarded-for"] as string | undefined) ?? null,
    });

    const lockedThenThrottled = lockedThenThrottledWaitFrom(email);

    if (lockedThenThrottled !== null) {
      const previous = lockedLoginAttempts.get(email ?? "") ?? 0;
      lockedLoginAttempts.set(email ?? "", previous + 1);

      if (previous === 0) {
        return fail(
          res,
          401,
          "ACCOUNT_LOCKED",
          "A conta foi travada por tentativas de acesso em série. Verifique seu e-mail para definir uma nova senha.",
        );
      }

      res.setHeader("Retry-After", String(lockedThenThrottled));
      return fail(
        res,
        429,
        "TOO_MANY_REQUESTS",
        "Muitas tentativas. Aguarde alguns instantes e tente de novo.",
      );
    }

    const rawRetryAfter = rawLoginRetryAfterFrom(email);

    if (rawRetryAfter) {
      if (rawRetryAfter.header !== null) {
        res.setHeader("Retry-After", rawRetryAfter.header);
      }

      return fail(
        res,
        429,
        "TOO_MANY_REQUESTS",
        "Muitas tentativas. Aguarde alguns instantes e tente de novo.",
      );
    }

    const waitSeconds = throttledWaitFrom(email);

    if (waitSeconds) {
      res.setHeader("Retry-After", String(waitSeconds));
      return fail(
        res,
        429,
        "TOO_MANY_REQUESTS",
        "Muitas tentativas. Aguarde alguns instantes e tente de novo.",
      );
    }

    if (email === LOCKED_ACCOUNT_EMAIL) {
      return fail(
        res,
        401,
        "ACCOUNT_LOCKED",
        "A conta foi travada por tentativas de acesso em série. Verifique seu e-mail para definir uma nova senha.",
      );
    }

    const role = email ? LOGIN_CREDENTIALS[email] : undefined;
    if (!role || password !== SEED_PASSWORD) {
      return fail(res, 401, "INVALID_CREDENTIALS", "As credenciais fornecidas estão incorretas.");
    }
    return ok(res, sessionPayload(accessTokenFor(role), refreshTokenFor(role)));
  },

  "POST /api/v1/auth/refresh": ({ body }, res) => {
    const { refresh_token } = (body ?? {}) as { refresh_token?: string };
    refreshCalls.push(refresh_token ?? "");
    const status = refreshStatusFrom(refresh_token);
    if (status) return fail(res, status, "SERVER_ERROR", "Falha ao renovar a sessão.");
    const shape = refreshShapeFrom(refresh_token);
    if (shape) return refreshWithShape(res, shape);
    const resuming = onboardingRenewalFrom(refresh_token);
    if (resuming) {
      return ok(
        res,
        sessionPayload(onboardingAccessToken(resuming.step, resuming.tag), refresh_token ?? ""),
      );
    }
    if (renewsIntoStale(refresh_token)) {
      return ok(res, sessionPayload(UNRECOGNIZED_ACCESS_TOKEN, refresh_token ?? ""));
    }
    const role = roleFromRefreshToken(refresh_token);
    if (!role) return fail(res, 401, "UNAUTHENTICATED", "Sessão expirada.");
    const renewed = sessionPayload(
      accessTokenFor(role),
      refreshTagFrom(refresh_token) ? (refresh_token ?? "") : refreshTokenFor(role),
    );
    const delay = refreshDelayFrom(refresh_token);
    if (delay) {
      setTimeout(() => ok(res, renewed), delay);
      return;
    }
    return ok(res, renewed);
  },

  "POST /api/v1/auth/logout": ({ role, headers }, res) => {
    logoutCalls.push(role ?? "anonymous");
    if (revokedSessions.has(sessionKey(headers))) {
      return fail(res, 401, "UNAUTHENTICATED", "Não autenticado.");
    }
    return send(res, 204);
  },

  "POST /api/v1/auth/email-change/confirm": ({ body, headers }, res) => {
    const { token } = (body ?? {}) as { token?: unknown };

    if (typeof token !== "string" || token === "") {
      return invalid(res, { token: ["O link de confirmação é obrigatório."] });
    }

    switch (token) {
      case EMAIL_CHANGE_TOKENS.valid: {
        const session = sessionKey(headers);
        if (session) revokedSessions.add(session);
        return ok(res, { email: EMAIL_CHANGE_CONFIRMED_EMAIL });
      }
      case EMAIL_CHANGE_TOKENS.used:
        return fail(res, 422, "EMAIL_CHANGE_LINK_USED", EMAIL_CHANGE_FAILURES.used);
      case EMAIL_CHANGE_TOKENS.taken:
        return fail(res, 422, "EMAIL_ADDRESS_TAKEN", EMAIL_CHANGE_FAILURES.taken);
      case EMAIL_CHANGE_TOKENS.throttled:
        res.setHeader("Retry-After", String(EMAIL_CHANGE_THROTTLE_WAIT_SECONDS));
        return fail(res, 429, "TOO_MANY_REQUESTS", "Muitas tentativas.");
      default:
        return fail(res, 422, "EMAIL_CHANGE_LINK_EXPIRED", EMAIL_CHANGE_FAILURES.expired);
    }
  },

  "GET /__e2e/logout-calls": (_ctx, res) => raw(res, { roles: logoutCalls }),
  "GET /__e2e/login-calls": (_ctx, res) => raw(res, { logins: loginForwardedFor }),
  "GET /__e2e/refresh-calls": (_ctx, res) => raw(res, { tokens: refreshCalls }),

  "POST /api/v1/auth/set-password": requireFields(
    ["token", "email", "password"],
    ({ body }, res) => {
      const { token, password, password_confirmation: confirmation } = (body ?? {}) as {
        token?: string;
        password?: string;
        password_confirmation?: string;
      };

      const problem = weakPassword(password ?? "", confirmation);
      if (problem) return invalid(res, { password: [problem] });
      if (token !== INVITE_TOKEN) {
        return invalid(res, { token: ["Link inválido ou expirado. Solicite um novo convite."] });
      }

      return raw(res, { message: "Senha definida com sucesso." });
    },
  ),

  "POST /api/v1/auth/forgot-password": ({ body }, res) => {
    const { email } = (body ?? {}) as { email?: string };
    const waitSeconds = throttledWaitFrom(email);

    if (waitSeconds) {
      res.setHeader("Retry-After", String(waitSeconds));
      return fail(res, 429, "TOO_MANY_REQUESTS", "Muitas tentativas.");
    }

    return ok(res, {
      message: "Se houver uma conta para este e-mail, enviamos o link de redefinição.",
    });
  },

  "POST /api/v1/onboarding/session": ({ body }, res) => {
    const { token } = (body ?? {}) as { token?: string };
    onboardingSessionCalls.push(token ?? "");

    if (!token) {
      return invalid(res, { token: ["O campo token é obrigatório."] });
    }

    const outcome = inviteOutcomeFrom(token);

    if (outcome === "unavailable") {
      return fail(res, 500, "SERVER_ERROR", "Falha ao abrir o convite.");
    }

    if (outcome === "throttled") {
      res.setHeader("Retry-After", String(INVITE_THROTTLE_WAIT_SECONDS));
      return fail(res, 429, "TOO_MANY_REQUESTS", "Muitas tentativas.");
    }
    // Inválido, expirado e já usado chegam aqui iguais: o contrato não os separa.
    if (outcome === "refused") {
      return invalid(res, { token: ["O convite não é válido ou já foi utilizado."] });
    }

    return ok(res, {
      ...sessionPayload(accessTokenFor("owner", "onboarding-pending"), refreshTokenFor("owner")),
      step: INVITE_NEXT_STEP,
    });
  },

  "POST /api/v1/onboarding/resend": requireFields(["email"], ({ body }, res) => {
    const { email } = (body ?? {}) as { email?: string };

    const waitSeconds = throttledWaitFrom(email);

    if (email === RATE_LIMITED_EMAIL || waitSeconds) {
      res.setHeader("Retry-After", String(waitSeconds ?? 60));
      return fail(res, 429, "TOO_MANY_REQUESTS", "Muitas tentativas. Tente de novo em instantes.");
    }

    return ok(res, { message: "Se houver um cadastro pendente, enviamos um novo link." });
  }),

  "GET /__e2e/onboarding-sessions": (_ctx, res) => raw(res, { tokens: onboardingSessionCalls }),

  "GET /__e2e/routes": (_ctx, res) => raw(res, { routes: inventory }),

  "POST /api/v1/onboarding/password": guard(
    ["owner"],
    requireFields(["password"], ({ body, onboarding }, res) => {
      const { password, password_confirmation: confirmation } = (body ?? {}) as {
        password?: string;
        password_confirmation?: string;
      };

      const problem = weakPassword(password ?? "", confirmation);
      if (problem) return invalid(res, { password: [problem] });

      return advanceOnboarding(res, onboarding, "profile_setup");
    }),
  ),

  "POST /api/v1/onboarding/profile": guard(["owner"], ({ body, onboarding }, res) => {
    const { name, cpf, phone } = (body ?? {}) as {
      name?: string;
      cpf?: string;
      phone?: string;
    };

    if (!name) return invalid(res, { name: ["O campo nome é obrigatório."] });
    if (!cpf || !/^\d{11}$/.test(cpf)) {
      return invalid(res, { cpf: ["O campo cpf deve ter 11 dígitos."] });
    }
    if (!phone) return invalid(res, { phone: ["O campo telefone é obrigatório."] });

    return advanceOnboarding(res, onboarding, "clinic_setup");
  }),

  "POST /api/v1/onboarding/clinic": guard(["owner"], ({ body, onboarding }, res) => {
    const fields = (body ?? {}) as Record<string, unknown>;
    const missing = REQUIRED_CLINIC_FIELDS.find((field) => !fields[field]);

    if (missing) {
      return invalid(res, { [missing]: [`O campo ${missing} é obrigatório.`] });
    }

    return advanceOnboarding(res, onboarding, "preferences");
  }),

  "POST /api/v1/onboarding/preferences": guard(["owner"], ({ body, onboarding }, res) => {
    const { timezone, opening_time, closing_time, uses_commission } = (body ?? {}) as {
      timezone?: string;
      opening_time?: string;
      closing_time?: string;
      uses_commission?: unknown;
    };

    if (!timezone || !TIMEZONE_VALUES.includes(timezone)) {
      return invalid(res, { timezone: ["O campo fuso horário é inválido."] });
    }
    if (!opening_time || !HALF_HOUR.test(opening_time)) {
      return invalid(res, { opening_time: ["O campo horário de abertura é inválido."] });
    }
    if (!closing_time || !HALF_HOUR.test(closing_time)) {
      return invalid(res, { closing_time: ["O campo horário de fechamento é inválido."] });
    }
    if (closing_time <= opening_time) {
      return invalid(res, {
        closing_time: ["O horário de fechamento deve ser posterior ao de abertura."],
      });
    }
    if (typeof uses_commission !== "boolean") {
      return invalid(res, { uses_commission: ["O campo comissão deve ser booleano."] });
    }

    return advanceOnboarding(res, onboarding, ONBOARDING_DONE_STEP);
  }),

  "GET /api/v1/me": ({ role, fault, permissions, onboarding, headers }, res) => {
    // Sessão viva que o backend recusa por permissão. O backend real não produz
    // 403 aqui hoje, então este é o estado defensivo que só o stub alcança.
    if (fault === "me-forbidden") {
      return fail(res, 403, "FORBIDDEN", "Acesso negado.");
    }
    if (fault === "me-unavailable") {
      return fail(res, 500, "SERVER_ERROR", "Falha ao carregar o perfil.");
    }
    if (!role) return fail(res, 401, "UNAUTHENTICATED", "Não autenticado.");
    if (fault === "me-without-permissions") {
      return ok(res, { ...USERS[role], clinic: { timezone: CLINIC_TIMEZONE } });
    }
    const roles = fault === "me-professional-and-admin" ? ["professional", "admin"] : USERS[role].roles;
    const me = {
      ...USERS[role],
      pending_email: pendingEmails.get(sessionKey(headers)) ?? null,
      permissions: permissionsOfSession(headers, roles, permissions),
    };
    if (fault === "me-nameless") {
      return ok(res, { ...me, name: "" });
    }
    if (fault === "me-professional-and-admin") {
      return ok(res, {
        ...me,
        roles: ["professional", "admin"],
        clinic: { timezone: CLINIC_TIMEZONE },
      });
    }
    if (fault === "me-in-team") {
      return ok(res, { ...me, email: TEAM[0].email, clinic: { timezone: CLINIC_TIMEZONE } });
    }
    if (fault === "me-without-clinic") {
      return ok(res, me);
    }
    if (fault === "clinic-timezone-null") {
      return ok(res, { ...me, clinic: { timezone: null } });
    }
    if (fault === "clinic-timezone-unknown") {
      return ok(res, { ...me, clinic: { timezone: CLINIC_TIMEZONE_UNKNOWN } });
    }
    if (fault === "clinic-timezone-equivalent") {
      return ok(res, { ...me, clinic: { timezone: CLINIC_TIMEZONE_EQUIVALENT } });
    }
    if (fault === "clinic-without-commission") {
      return ok(res, { ...me, clinic: { uses_commission: false } });
    }
    if (fault === "onboarding-pending") {
      const step = onboarding
        ? (onboardingSteps.get(onboarding.tag) ?? onboarding.step)
        : INVITE_NEXT_STEP;
      const document = onboarding?.document ? { document: onboarding.document } : {};

      return ok(res, {
        ...me,
        clinic: {
          uses_commission: true,
          onboarding_completed: step === ONBOARDING_DONE_STEP,
          onboarding_step: step,
          ...document,
        },
      });
    }
    return ok(res, { ...me, clinic: { timezone: CLINIC_TIMEZONE } });
  },

  "GET /api/v1/dashboard/professional": guard(["professional"], (_ctx, res) =>
    ok(res, PROFESSIONAL_DASHBOARD),
  ),

  "GET /api/v1/dashboard": guard(CLINIC_MANAGERS, ({ role }, res) => {
    const seesRevenue = role !== null && FINANCIAL_MANAGERS.includes(role);
    const revenue = seesRevenue ? CLINIC_DASHBOARD.today.revenue : null;
    return ok(res, { ...CLINIC_DASHBOARD, today: { ...CLINIC_DASHBOARD.today, revenue } });
  }),

  "GET /api/v1/dashboard/activity": guard(CLINIC_MANAGERS, ({ fault, search }, res) => {
    const requested = search.get("limit") ?? "";
    let limit = DEFAULT_ACTIVITY_LIMIT;

    if (requested !== "") {
      if (!INTEGER.test(requested)) {
        return invalidField(res, "limit", "O campo limit deve ser um número inteiro.");
      }
      limit = Number(requested);
      if (limit < 1) return invalidField(res, "limit", "O campo limit deve ser no mínimo 1.");
      if (limit > ACTIVITY_LIMIT_MAX) {
        return invalidField(
          res,
          "limit",
          `O campo limit não pode ser maior que ${ACTIVITY_LIMIT_MAX}.`,
        );
      }
    }

    if (fault === "dashboard-activity-unavailable") {
      return fail(res, 500, "SERVER_ERROR", "Falha ao carregar a atividade recente.");
    }

    return ok(res, fault === "dashboard-activity-empty" ? [] : DASHBOARD_ACTIVITY.slice(0, limit));
  }),

  "GET /api/v1/appointments": guard(SCHEDULING, ({ search, fault }, res) => {
    const from = search.get("date");
    if (!from || !ISO_DATE.test(from)) {
      return invalid(res, { date: ["O campo date deve corresponder ao formato Y-m-d."] });
    }
    const to = search.get("to");
    if (to !== null && (!ISO_DATE.test(to) || to < from)) {
      return invalid(res, { to: ["O campo to deve ser uma data posterior ou igual a date."] });
    }

    const collection = fault === "appointments-in-review" ? APPOINTMENTS_IN_REVIEW : APPOINTMENTS;
    const professionalId = search.get("professional_id");
    const items = collection.filter(
      (appointment) =>
        overlapsRange(appointment as StubRange, from, to ?? from) &&
        (!professionalId || appointment.professional_id === professionalId),
    );
    return ok(res, items);
  }),
  "GET /api/v1/appointments/availability": guard(SCHEDULING, (_ctx, res) => ok(res, AVAILABILITY)),
  "POST /api/v1/appointments": guard(
    SCHEDULING,
    requireFields(
      ["client_id", "professional_id", "procedure_id", "room_id", "starts_at"],
      ({ body }, res) => ok(res, created(APPOINTMENTS[0], body), 201),
    ),
  ),

  // A agenda com revisões traz mais um profissional, para que o filtro recorte a conta.
  "GET /api/v1/professionals": guard(SCHEDULING, ({ fault }, res) => {
    if (fault === "professionals-roster") return ok(res, PROFESSIONALS_ROSTER);
    if (fault === "professionals-empty") return ok(res, []);

    return ok(res, fault === "appointments-in-review" ? TEAM_WITH_REVIEW : TEAM);
  }),
  "POST /api/v1/professionals": guard(
    ["owner", "admin"],
    requireFields(["name", "email", "job_title"], ({ body }, res) => {
      const sent = body as ProfessionalForm;
      return saveProfessional(
        res,
        sent,
        {
          id: CREATED_PROFESSIONAL_ID,
          name: String(sent.name),
          email: String(sent.email),
          is_owner: false,
          is_active: true,
          pending_activation: true,
          job_title: null,
          council_registration: null,
          specialties: [],
          procedure_ids: [],
          upcoming_appointments_count: 0,
          current_absence: null,
          next_absence: null,
        },
        201,
      );
    }),
  ),

  "GET /api/v1/clients": ({ role, permissions, search, headers }, res) => {
    if (!role) return fail(res, 401, "UNAUTHENTICATED", "Não autenticado.");
    const granted = permissionsOfSession(headers, USERS[role].roles, permissions);
    const wholeClinic =
      granted.includes("patients.view") || granted.includes("medical-records.full-access");
    const active = search.get("active");
    const term = search.get("search")?.toLowerCase();
    let items = wholeClinic
      ? CLIENT_LIST_ITEMS
      : CLIENT_LIST_ITEMS.filter((c) => CLIENTS_ATTENDED_BY_PROFESSIONAL.has(c.id));
    if (active !== null) items = items.filter((c) => String(c.is_active) === active);
    if (term) items = items.filter((c) => c.full_name.toLowerCase().includes(term));
    return laravelCollection(res, items, "clients");
  },
  "POST /api/v1/clients": guard(
    ["owner", "admin", "receptionist"],
    requireFields(["full_name", "cpf", "birth_date", "gender", "phone"], ({ body }, res) =>
      ok(res, { ...created(CLIENTS[0], body), id: IDS.client }, 201),
    ),
  ),

  "GET /api/v1/users": ({ search }, res) => {
    const term = search.get("search")?.toLowerCase();
    const items = term
      ? STAFF.filter((u) => u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term))
      : STAFF;
    return paginated(res, items);
  },
  "POST /api/v1/users": guard(
    ["owner", "admin"],
    requireFields(["name", "email", "role"], ({ body }, res) => {
      const role = String((body as { role?: unknown }).role ?? "");

      return ok(
        res,
        {
          ...created(STAFF[0], body),
          id: IDS.userAdmin,
          roles: [role],
          permissions: ROLE_PERMISSIONS[role] ?? [],
          pending_activation: true,
          email_verified_at: null,
        },
        201,
      );
    }),
  ),

  "GET /api/v1/procedures": ({ search, fault }, res) => {
    const term = search.get("search")?.toLowerCase();
    const active = search.get("active");
    let items = fault === "professionals-roster" ? PROCEDURE_CATALOG : PROCEDURES;
    if (term) items = items.filter((p) => p.name.toLowerCase().includes(term));
    if (active !== null) items = items.filter((p) => String(p.is_active) === active);
    return paginated(res, items);
  },
  "POST /api/v1/procedures": guard(
    ["owner", "admin"],
    requireFields(["name", "duration_minutes", "price", "commission_type", "commission_value"], ({ body }, res) =>
      saveProcedure(res, body, 201, IDS.procedure),
    ),
  ),

  "GET /api/v1/rooms": guard(["owner", "admin"], ({ search }, res) => {
    const term = search.get("search")?.toLowerCase();
    const items = term ? ROOMS.filter((r) => r.name.toLowerCase().includes(term)) : ROOMS;
    return paginated(res, items);
  }),
  "GET /api/v1/rooms/occupancy": guard(["owner", "admin"], (_ctx, res) => ok(res, ROOM_OCCUPANCY)),

  "GET /api/v1/maintenance-windows": guard(["owner", "admin"], ({ search }, res) =>
    paginatedSlice(res, MAINTENANCE_WINDOWS, search, 15),
  ),
  "POST /api/v1/maintenance-windows": guard(
    ["owner", "admin"],
    requireFields(["maintainable_type", "maintainable_id", "starts_at", "ends_at"], ({ body, fault }, res) => {
      const sent = body as Record<string, string | null>;
      const type = sent.maintainable_type;
      if (type !== "room" && type !== "equipment") {
        return invalid(res, { maintainable_type: ["Recurso inválido. Use room ou equipment."] });
      }
      const pool: readonly { id: string; name: string }[] = type === "room" ? ROOMS : EQUIPMENT;
      const resource = pool.find((item) => item.id === sent.maintainable_id);
      if (!resource) return notFound(res);

      const startsAt = clinicInstant(String(sent.starts_at));
      const endsAt = clinicInstant(String(sent.ends_at));
      const appointments = fault === "appointments-in-review" ? APPOINTMENTS_IN_REVIEW : APPOINTMENTS;

      return ok(
        res,
        {
          id: IDS.maintenanceCreated,
          resource: { type, id: resource.id, name: resource.name },
          starts_at: startsAt,
          ends_at: endsAt,
          notes: sent.notes ?? null,
          created_at: new Date().toISOString(),
          flagged_for_review:
            type === "room"
              ? flaggedUnderRoomMaintenance(appointments, resource.id, startsAt, endsAt)
              : 0,
        },
        201,
      );
    }),
  ),

  "POST /api/v1/me/email-change": authenticated(({ body, role, headers }, res) => {
    const { email, current_password: currentPassword } = (body ?? {}) as {
      email?: string;
      current_password?: string;
    };
    const details: Record<string, string[]> = {};

    if (!email) details.email = ["O campo e-mail é obrigatório."];
    else if (role && email === USERS[role].email) details.email = ["O novo e-mail é igual ao atual."];

    if (!currentPassword) details.current_password = ["O campo senha atual é obrigatório."];
    else if (currentPassword !== SEED_PASSWORD) {
      details.current_password = ["A senha atual está incorreta."];
    }

    if (!email || Object.keys(details).length > 0) return invalid(res, details);

    pendingEmails.set(sessionKey(headers), email);
    return ok(res, { pending_email: email }, 202);
  }),

  "POST /api/v1/me/email-change/resend": authenticated(({ headers }, res) => {
    const pending = pendingEmails.get(sessionKey(headers));
    if (!pending) return fail(res, 409, "RESOURCE_CONFLICT", "Não há troca de e-mail pendente.");

    return ok(res, { pending_email: pending }, 202);
  }),

  "GET /api/v1/auth/sessions": authenticated((_ctx, res) => ok(res, AUTH_SESSIONS)),
  "DELETE /api/v1/auth/sessions": authenticated((_ctx, res) => send(res, 204)),
  "POST /api/v1/rooms": guard(
    ["owner", "admin"],
    requireFields(["name", "capacity"], ({ body }, res) =>
      ok(res, { ...created(ROOMS[0], body), id: IDS.room }, 201),
    ),
  ),

  "GET /api/v1/equipment": ({ search }, res) => {
    const term = search.get("search")?.toLowerCase();
    const items = term
      ? EQUIPMENT.filter((e) => e.name.toLowerCase().includes(term))
      : EQUIPMENT;
    return paginated(res, items);
  },
  // O lookup devolve só id/name dos equipamentos ativos, já ordenados pelo nome
  // (o repositório filtra e ordena no servidor).
  "GET /api/v1/equipment/lookup": guard(["owner", "admin"], (_ctx, res) =>
    ok(
      res,
      EQUIPMENT.filter((item) => item.is_active)
        .map((item) => ({ id: item.id, name: item.name }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    ),
  ),
  "POST /api/v1/equipment": guard(
    ["owner", "admin"],
    requireFields(["name"], ({ body }, res) =>
      ok(res, { ...created(EQUIPMENT[0], body), id: IDS.equipment }, 201),
    ),
  ),

  "GET /api/v1/clinic/settings": ({ fault }, res) =>
    ok(res, {
      ...CLINIC_SETTINGS,
      uses_commission: fault !== "clinic-without-commission",
    }),
  "PUT /api/v1/clinic/settings": ({ body }, res) =>
    ok(res, { ...created(CLINIC_SETTINGS, body), flagged_for_review: [] }),

  "GET /api/v1/settings/permissions": managesTeam((_ctx, res) => ok(res, PERMISSION_MATRIX)),

  "GET /api/v1/clinical/applied-products": ({ fault }, res) => {
    if (fault === "vocabulary-unavailable") {
      return fail(res, 500, "SERVER_ERROR", "Falha ao carregar os produtos da clínica.");
    }
    return ok(res, fault === "vocabulary-seeded" ? CLINIC_PRODUCT_VOCABULARY : []);
  },

  "GET /api/v1/financial/summary": guard(FINANCIAL_MANAGERS, ({ fault, search }, res) => {
    if (fault === "summary-unavailable") {
      return fail(res, 500, "SERVER_ERROR", "Falha ao carregar o resumo do período.");
    }

    const professionalId = search.get("professional_id") ?? "";
    if (!isProfessionalId(professionalId)) return invalidProfessional(res);

    const requestedPeriod = search.get("period") ?? "";
    if (!isPeriod(requestedPeriod)) return invalidPeriod(res);
    const period = requestedPeriod || currentPeriod();

    return ok(
      res,
      financialSummaryFor(
        period,
        fault === "clinic-without-commission",
        professionalId,
      ),
    );
  }),

  "GET /api/v1/financial/revenue-daily": guard(FINANCIAL_MANAGERS, ({ fault, search }, res) => {
    if (fault === "revenue-daily-forbidden") {
      return fail(res, 403, "FORBIDDEN", "Acesso negado ao relatório de faturamento.");
    }
    if (fault === "revenue-daily-unavailable") {
      return fail(res, 500, "SERVER_ERROR", "Falha ao carregar o faturamento por dia.");
    }

    const professionalId = search.get("professional_id") ?? "";
    if (!isProfessionalId(professionalId)) return invalidProfessional(res);

    const requestedPeriod = search.get("period") ?? "";
    if (!isPeriod(requestedPeriod)) return invalidPeriod(res);
    const period = requestedPeriod || currentPeriod();

    return ok(res, revenueDailyFor(period, professionalId, fault === "revenue-daily-empty"));
  }),

  "GET /api/v1/financial/revenue-by-procedure": guard(
    FINANCIAL_MANAGERS,
    ({ fault, search }, res) => {
      if (fault === "revenue-by-procedure-forbidden") {
        return fail(res, 403, "FORBIDDEN", "Acesso negado ao relatório de faturamento.");
      }
      if (fault === "revenue-by-procedure-unavailable") {
        return fail(res, 500, "SERVER_ERROR", "Falha ao carregar o faturamento por procedimento.");
      }

      const professionalId = search.get("professional_id") ?? "";
      if (!isProfessionalId(professionalId)) return invalidProfessional(res);

      const requestedPeriod = search.get("period") ?? "";
      if (!isPeriod(requestedPeriod)) return invalidPeriod(res);
      const period = requestedPeriod || currentPeriod();

      return ok(
        res,
        revenueByProcedureFor(period, professionalId, fault === "revenue-by-procedure-empty"),
      );
    },
  ),

  "GET /api/v1/financial/revenue-by-professional": guard(
    FINANCIAL_MANAGERS,
    ({ fault, search }, res) => {
      if (fault === "revenue-by-professional-forbidden") {
        return fail(res, 403, "FORBIDDEN", "Acesso negado.");
      }
      if (fault === "revenue-by-professional-unavailable") {
        return fail(res, 500, "SERVER_ERROR", "Falha ao carregar a receita por profissional.");
      }

      const requestedPeriod = search.get("period") ?? "";
      if (!isPeriod(requestedPeriod)) return invalidPeriod(res);
      const period = requestedPeriod || currentPeriod();

      return ok(
        res,
        revenueByProfessionalFor(
          period,
          fault === "clinic-without-commission",
          fault === "revenue-by-professional-empty",
        ),
      );
    },
  ),

  "GET /api/v1/analytics/age-bands": guard(FINANCIAL_MANAGERS, (_ctx, res) => ok(res, AGE_BANDS)),

  "GET /api/v1/analytics/procedure-propensity": guard(FINANCIAL_MANAGERS, ({ fault, search }, res) => {
    const band = search.get("age_band");
    if (!band) return invalidField(res, "age_band", "O campo age_band é obrigatório.");
    if (!(AGE_BANDS as readonly string[]).includes(band)) {
      return invalidField(res, "age_band", "A faixa etária informada não recebe recomendação.");
    }

    return ok(res, ageBandRecommendationFor(band, fault));
  }),

  "GET /api/v1/financial/export": guard(FINANCIAL_MANAGERS, ({ fault, search }, res) => {
    const professionalId = search.get("professional_id") ?? "";
    if (!isProfessionalId(professionalId)) return invalidProfessional(res);

    const requestedPeriod = search.get("period") ?? "";
    if (!isPeriod(requestedPeriod)) return invalidPeriod(res);
    const period = requestedPeriod || currentPeriod();

    const format = search.get("format") ?? "csv";
    if (format !== "csv" && format !== "pdf") {
      return invalidField(res, "format", "O valor do campo format é inválido.");
    }

    const withoutCommission = fault === "clinic-without-commission";

    if (format === "pdf") {
      if (!withoutCommission) {
        return invalidField(
          res,
          "format",
          "O relatório em PDF está disponível apenas para clínica que não trabalha com comissão.",
        );
      }
      return pdfFile(res, `relatorio-financeiro-${period}.pdf`, MEDICAL_RECORD_PDF);
    }

    return csvFile(
      res,
      `relatorio-financeiro-${period}.csv`,
      financialExportCsv(period, professionalId, withoutCommission),
    );
  }),

  "POST /api/v1/commissions/close": guard(FINANCIAL_MANAGERS, ({ fault, body }, res) => {
    if (fault === "close-rejected") {
      return fail(res, 422, "VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        period: ["Não há comissão em aberto neste período."],
      });
    }
    if (fault === "close-without-commission") {
      return fail(res, 422, "VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        period: ["Esta clínica não trabalha com comissão."],
      });
    }
    if (fault === "close-unavailable") {
      return fail(res, 500, "SERVER_ERROR", "Falha ao fechar o período.");
    }

    const { period } = (body ?? {}) as { period?: string };
    if (!period) return invalid(res, { period: ["O campo period é obrigatório."] });
    if (!isPeriod(period)) return invalidPeriod(res);

    return ok(res, commissionsClosedFor(period));
  }),

  "GET /api/v1/commissions": guard(COMMISSION_VIEWERS, ({ role, fault, search }, res) => {
    if (fault === "commissions-forbidden") {
      return fail(res, 403, "FORBIDDEN", "Acesso negado ao módulo financeiro.");
    }
    if (fault === "commissions-unavailable") {
      return fail(res, 500, "SERVER_ERROR", "Falha ao carregar as comissões.");
    }

    const professionalId = search.get("professional_id") ?? "";
    if (!isProfessionalId(professionalId)) return invalidProfessional(res);

    const requestedPeriod = search.get("period") ?? "";
    if (!isPeriod(requestedPeriod)) return invalidPeriod(res);
    const period = requestedPeriod || currentPeriod();

    const modeOff = fault === "clinic-without-commission";
    const inPeriod = commissionsOf(
      modeOff ? commissionsWithModeOff(period) : commissionsFor(period),
      professionalId,
    );
    const own = role === "professional" ? ownCommissions(inPeriod) : inPeriod;
    const items =
      fault === "commissions-empty"
        ? []
        : fault === "commissions-unreadable"
          ? UNREADABLE_COMMISSIONS
          : own;

    const requested = Number(search.get("page"));
    const currentPage = Number.isFinite(requested) && requested >= 1 ? Math.trunc(requested) : 1;
    const closed =
      fault === "commissions-paid"
        ? { period_status: "paid" as const, paid_at: COMMISSIONS_PAID_AT }
        : modeOff && period === COMMISSION_OFF_PAID_PERIOD
          ? { period_status: "paid" as const, paid_at: COMMISSION_OFF_PAID_AT }
          : {};

    return raw(res, commissionsBody(items, period, currentPage, { ...closed, uses_commission: !modeOff }));
  }),

  // A API real recusa com 422 o mês sem comissão do profissional e, na clínica sem
  // comissão, o mês sem comissão gravada; o stub entrega o PDF nesses casos, porque
  // a tela não chega a pedir.
  "GET /api/v1/commissions/export": guard(COMMISSION_VIEWERS, ({ role, search }, res) => {
    const period = search.get("period") ?? "";
    if (!PERIOD.test(period)) return invalidPeriod(res);

    const professionalId =
      role === "professional" ? IDS.professional : (search.get("professional_id") ?? "");
    if (!professionalId) {
      return invalid(res, { professional_id: ["Informe o profissional do extrato."] });
    }

    const professional = COMMISSION_PROFESSIONALS.find(({ id }) => id === professionalId);
    if (!professional) return invalidProfessional(res);

    return pdfFile(
      res,
      `extrato-comissoes-${slugOf(professional.name)}-${period}.pdf`,
      MEDICAL_RECORD_PDF,
    );
  }),

  "POST /api/v1/portal/register": requireFields(
    ["name", "email", "password", "cpf", "clinic_id"],
    ({ body }, res) => {
      const {
        name,
        email,
        cpf,
        password,
        password_confirmation: confirmation,
        clinic_id: clinicId,
      } = (body ?? {}) as Record<string, string | undefined>;

      const details: Record<string, string[]> = {};
      if (email && !EMAIL.test(email)) {
        details.email = ["The email field must be a valid email address."];
      } else if (email && Object.hasOwn(LOGIN_CREDENTIALS, email)) {
        details.email = ["Este e-mail já está em uso."];
      }
      if (name && name.length > 255) {
        details.name = ["The name field must not be greater than 255 characters."];
      }
      if (cpf && cpf.length > 14) {
        details.cpf = ["The cpf field must not be greater than 14 characters."];
      }
      if (clinicId !== CLINIC_ID) {
        details.clinic_id = ["A clínica informada não existe."];
      }
      const passwordProblem = weakPassword(password ?? "", confirmation);
      if (passwordProblem) details.password = [passwordProblem];
      if (Object.keys(details).length > 0) return invalid(res, details);

      return ok(
        res,
        {
          user: {
            id: IDS.client,
            name,
            email,
            clinic_id: CLINIC_ID,
            roles: ["client"],
            permissions: ROLE_PERMISSIONS.client,
            is_active: null,
            pending_activation: true,
            email_verified_at: null,
            created_at: PORTAL_NOW,
          },
          access_token: accessTokenFor("client"),
          refresh_token: refreshTokenFor("client"),
          token_type: "Bearer",
          expires_in: 3600,
          refresh_token_expires_in: 604800,
        },
        201,
      );
    },
  ),

  "GET /api/v1/portal/profile": guard(["client"], (_ctx, res) => ok(res, PORTAL_PROFILE)),

  "PATCH /api/v1/portal/profile": guard(["client"], ({ body }, res) => {
    const { phone } = (body ?? {}) as { phone?: unknown };

    if (phone !== null && typeof phone !== "string") {
      return invalid(res, { phone: ["O campo phone deve ser um texto."] });
    }

    if (typeof phone === "string" && phone.length > 20) {
      return invalid(res, { phone: ["O campo phone não pode ter mais de 20 caracteres."] });
    }

    return ok(res, {
      id: IDS.client,
      name: USERS.client.name,
      email: USERS.client.email,
      phone: phone ?? null,
    });
  }),

  "GET /api/v1/portal/procedures": guard(["client"], (_ctx, res) =>
    ok(res, PORTAL_PROCEDURES),
  ),

  "GET /api/v1/portal/availability": guard(["client"], ({ search }, res) => {
    const procedureId = search.get("procedure_id") ?? "";
    const date = search.get("date") ?? "";
    const details: Record<string, string[]> = {};

    if (!UUID.test(procedureId)) {
      details.procedure_id = ["O campo procedure id deve ser um UUID válido."];
    }

    if (!ISO_DATE.test(date)) {
      details.date = ["O campo date não corresponde ao formato Y-m-d."];
    }

    if (Object.keys(details).length > 0) return invalid(res, details);

    if (!PORTAL_PROCEDURES.some((procedure) => procedure.id === procedureId)) {
      return invalid(res, { procedure_id: ["Procedimento não encontrado ou inativo."] });
    }

    if (date !== PORTAL_AVAILABILITY_DATE) return ok(res, []);

    return ok(res, PORTAL_AVAILABILITY);
  }),

  "POST /api/v1/portal/appointments": guard(
    ["client"],
    requireFields(["procedure_id", "professional_id", "starts_at"], ({ body }, res) => {
      const { procedure_id: procedureId, professional_id: professionalId, starts_at: startsAt } =
        (body ?? {}) as Record<string, string | undefined>;

      const procedure = PORTAL_PROCEDURES.find((item) => item.id === procedureId);

      if (!procedure) {
        return invalid(res, {
          procedure_id: ["Este procedimento não está disponível para agendamento online."],
        });
      }

      if (!professionalId || !UUID.test(professionalId)) return invalidProfessional(res);

      // Slot tomado entre a consulta de disponibilidade e a confirmação. O portal
      // recusa como erro de validação, não como 409: é o que o backend faz, para
      // não responder de dois jeitos ao mesmo conflito.
      if (startsAt === PORTAL_TAKEN_SLOT) {
        return invalid(res, {
          starts_at: ["Este horário não está mais disponível para o profissional."],
        });
      }

      if (!startsAt || Number.isNaN(new Date(startsAt).getTime())) {
        return invalid(res, { starts_at: ["O campo starts at não é uma data válida."] });
      }

      return ok(
        res,
        {
          id: IDS.portalCreated,
          status: "pending",
          starts_at: startsAt,
          ends_at: portalEndsAt(startsAt, procedure.duration_minutes),
          price: procedure.price,
          procedure: {
            id: procedure.id,
            name: procedure.name,
            duration_minutes: procedure.duration_minutes,
          },
          professional: portalProfessional(professionalId),
        },
        201,
      );
    }),
  ),

  "GET /api/v1/portal/appointments": guard(["client"], ({ search }, res) => {
    const scope = search.get("scope");

    if (scope !== null && scope !== "upcoming" && scope !== "past") {
      return invalid(res, { scope: ["O campo scope é inválido."] });
    }

    const status = search.get("status");

    if (status !== null && !PORTAL_STATUSES.includes(status)) {
      return invalid(res, { status: ["O campo status é inválido."] });
    }

    const procedureId = search.get("procedure_id");

    if (procedureId !== null && !UUID.test(procedureId)) {
      return invalid(res, { procedure_id: ["O campo procedure id deve ser um UUID válido."] });
    }

    // `BelongsToClinic`: procedimento de outra clínica é recusa de validação.
    if (procedureId && !PORTAL_PROCEDURES.some((item) => item.id === procedureId)) {
      return invalid(res, { procedure_id: ["O procedimento selecionado é inválido."] });
    }

    const perPage = search.get("per_page");

    if (perPage !== null && !isPortalPerPage(perPage)) {
      return invalid(res, { per_page: ["O campo per page é inválido."] });
    }

    return portalPaginated(
      res,
      portalFiltered(portalScoped(scope), status, procedureId),
      search,
    );
  }),

  "GET /api/v1/privacy/requests": guard(["client"], (_ctx, res) => ok(res, PRIVACY_REQUESTS)),
  "POST /api/v1/privacy/requests": guard(
    ["client"],
    requireFields(["type"], ({ body }, res) => {
      const { type } = (body ?? {}) as { type?: string };
      if (type !== "export" && type !== "deletion") {
        return invalid(res, { type: ["The selected type is invalid."] });
      }

      return ok(res, { ...PRIVACY_REQUESTS[0], id: IDS.privacyDeletion, type }, 201);
    }),
  ),
};

// Rotas dinâmicas (path param). As respostas são estáticas, então o handler
// ignora o id capturado. Testadas por ordem, após as rotas exatas.
const dynamicRoutes: { method: string; pattern: RegExp; handler: Handler }[] = [
  {
    method: "PUT",
    pattern: /^\/api\/v1\/settings\/permissions\/[^/]+$/,
    handler: (ctx, res) =>
      (MATRIX_ROLES as readonly string[]).includes(segment(ctx.path, -1))
        ? updateRolePermissions(ctx, res)
        : notFound(res),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/analytics\/procedure-propensity\/clients\/[^/]+$/,
    handler: guard(FINANCIAL_MANAGERS, ({ fault, path }, res) => {
      const clientId = segment(path, -1);
      if (!CLIENTS.some((client) => client.id === clientId)) return notFound(res);

      return ok(res, clientRecommendationFor(clientId, fault));
    }),
  },
  // Portal — cancelamento pelo próprio cliente, com a janela de 24h. A recusa é
  // fiel ao backend, mas o cancelamento aceito não é gravado: a lista relida
  // depois continua mostrando o agendamento de pé. Estado global aqui vazaria
  // entre os testes, que rodam em paralelo com o mesmo token de cliente — quem
  // precisa afirmar a lista após o cancelamento usa override de proxy-mock.
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/portal\/appointments\/[^/]+\/cancel$/,
    handler: guard(["client"], ({ path }, res) => {
      const appointment = PORTAL_APPOINTMENTS.find((item) => item.id === segment(path, -2));

      if (!appointment) return notFound(res);

      if (!PORTAL_CANCELLABLE_STATUSES.includes(appointment.status)) {
        return invalidStatus(res, "Apenas agendamentos pendentes ou confirmados podem ser cancelados.");
      }

      if ((startsAt(appointment) - portalNow()) / 3_600_000 < PORTAL_CANCEL_WINDOW_HOURS) {
        return invalid(res, {
          starts_at: ["Cancelamentos com menos de 24h de antecedência devem ser feitos por telefone."],
        });
      }

      // Sem `procedure`/`professional`: o cancelamento do backend recarrega o
      // agendamento sem as relações, e o resource omite o que não veio.
      return ok(res, {
        id: appointment.id,
        status: "cancelled",
        starts_at: appointment.starts_at,
        ends_at: appointment.ends_at,
        price: appointment.price,
      });
    }),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/clients\/[^/]+\/appointments$/,
    handler: ({ search }, res) => {
      const status = search.get("status");
      const items = CLIENT_APPOINTMENTS.filter(
        (appointment) => !status || appointment.status === status,
      ).sort((a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime());
      return paginatedSlice(res, items, search);
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/clients\/[^/]+\/summary$/,
    handler: (_ctx, res) => ok(res, CLIENT_SUMMARY),
  },
  // O profissional exporta qualquer paciente conhecido do stub; a API real
  // responde 404 para o paciente que ele não atendeu.
  {
    method: "GET",
    pattern: /^\/api\/v1\/clients\/[^/]+\/medical-record\.pdf$/,
    handler: guard(MEDICAL_RECORD_VIEWERS, ({ path }, res) => {
      if (!CLIENTS.some((client) => client.id === segment(path, -2))) return notFound(res);
      return pdfFile(res, `prontuario-${currentDate()}.pdf`, MEDICAL_RECORD_PDF);
    }),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/clients\/[^/]+\/timeline$/,
    handler: ({ search, role }, res) => {
      const appointmentId = search.get("appointment_id");
      const items = appointmentId
        ? TIMELINE.filter((entry) => entry.appointment_id === appointmentId)
        : TIMELINE;
      return paginatedSlice(
        res,
        items.map((entry) => ({ ...entry, can_add_photos: canAddPhotos(entry.status, role) })),
        search,
      );
    },
  },

  {
    method: "GET",
    pattern: /^\/api\/v1\/clients\/[^/]+\/compare$/,
    handler: ({ search }, res) => {
      const sessionA = comparisonSessionFor(search.get("session_a") ?? "");
      const sessionB = comparisonSessionFor(search.get("session_b") ?? "");
      if (!sessionA || !sessionB) {
        return fail(res, 404, "NOT_FOUND", "Prontuário não encontrado.");
      }
      return ok(res, { session_a: sessionA, session_b: sessionB });
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/clients\/[^/]+$/,
    handler: (ctx, res) =>
      ok(res, CLIENTS.find((client) => client.id === segment(ctx.path, -1)) ?? CLIENTS[0]),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/clients\/[^/]+$/,
    handler: ({ body }, res) => ok(res, created(CLIENTS[0], body)),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/clients\/[^/]+$/,
    handler: (_ctx, res) => send(res, 204),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/users\/[^/]+$/,
    handler: ({ body }, res) => ok(res, created(STAFF[0], body)),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/rooms\/[^/]+$/,
    handler: ({ body }, res) => ok(res, created(ROOMS[0], body)),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/rooms\/[^/]+$/,
    handler: guard(["owner", "admin"], (_ctx, res) => send(res, 204)),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/rooms\/[^/]+\/deactivate$/,
    handler: guard(["owner", "admin"], (ctx, res) =>
      ok(res, { ...ROOMS[0], id: segment(ctx.path, -2), is_active: false }),
    ),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/rooms\/[^/]+\/activate$/,
    handler: guard(["owner", "admin"], (ctx, res) =>
      ok(res, { ...ROOMS[0], id: segment(ctx.path, -2), is_active: true }),
    ),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/equipment\/[^/]+$/,
    handler: ({ body }, res) => ok(res, created(EQUIPMENT[0], body)),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/equipment\/[^/]+$/,
    handler: guard(["owner", "admin"], (_ctx, res) => send(res, 204)),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/equipment\/[^/]+\/deactivate$/,
    handler: guard(["owner", "admin"], (ctx, res) =>
      ok(res, { ...EQUIPMENT[0], id: segment(ctx.path, -2), is_active: false }),
    ),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/equipment\/[^/]+\/activate$/,
    handler: guard(["owner", "admin"], (ctx, res) =>
      ok(res, { ...EQUIPMENT[0], id: segment(ctx.path, -2), is_active: true }),
    ),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/professionals\/[^/]+$/,
    handler: guard(["owner", "admin"], (ctx, res) => {
      const target = KNOWN_PROFESSIONALS.find((person) => person.id === segment(ctx.path, -1));
      if (!target) return notFound(res);
      const sent = (ctx.body ?? {}) as ProfessionalForm;
      if (Object.keys(sent).join() === "is_active") return changeActive(res, target, sent.is_active === true);
      return requireFields(["name", "job_title"], (_ctx, response) =>
        saveProfessional(response, sent, target, 200),
      )(ctx, res);
    }),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/professionals\/[^/]+\/absences$/,
    handler: guard(["owner", "admin"], (ctx, res) => {
      const professional = KNOWN_PROFESSIONALS.find((person) => person.id === segment(ctx.path, -2));
      if (!professional) return notFound(res);
      return ok(res, pendingAbsences(professional));
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/professionals\/[^/]+\/absences$/,
    handler: guard(["owner", "admin"], (ctx, res) => {
      const professional = KNOWN_PROFESSIONALS.find((person) => person.id === segment(ctx.path, -2));
      if (!professional) return notFound(res);
      return saveAbsence(res, professional, (ctx.body ?? {}) as AbsenceForm, CREATED_ABSENCE_ID, 201);
    }),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/professionals\/[^/]+\/absences\/[^/]+$/,
    handler: guard(["owner", "admin"], (ctx, res) => {
      const professional = KNOWN_PROFESSIONALS.find((person) => person.id === segment(ctx.path, -3));
      if (!professional) return notFound(res);
      return saveAbsence(res, professional, (ctx.body ?? {}) as AbsenceForm, segment(ctx.path, -1), 200);
    }),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/professionals\/[^/]+\/absences\/[^/]+$/,
    handler: guard(["owner", "admin"], (ctx, res) => {
      const professional = KNOWN_PROFESSIONALS.find((person) => person.id === segment(ctx.path, -3));
      if (!professional) return notFound(res);
      return send(res, 204);
    }),
  },
  // Procedimentos (as rotas /:id/professionals e /:id/rooms abaixo têm dois
  // segmentos e não colidem com este /:id).
  {
    method: "PUT",
    pattern: /^\/api\/v1\/procedures\/[^/]+$/,
    handler: ({ body }, res) => saveProcedure(res, body, 200),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/procedures\/[^/]+$/,
    handler: guard(["owner", "admin"], (_ctx, res) => send(res, 204)),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/procedures\/[^/]+\/deactivate$/,
    handler: guard(["owner", "admin"], (ctx, res) =>
      ok(res, { ...PROCEDURES[0], id: segment(ctx.path, -2), is_active: false }),
    ),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/procedures\/[^/]+\/activate$/,
    handler: guard(["owner", "admin"], (ctx, res) =>
      ok(res, { ...PROCEDURES[0], id: segment(ctx.path, -2), is_active: true }),
    ),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/procedures\/[^/]+\/professionals$/,
    handler: guard(SCHEDULING, (_ctx, res) => ok(res, PROFESSIONALS)),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/procedures\/[^/]+\/rooms$/,
    handler: guard(SCHEDULING, (_ctx, res) => ok(res, ROOMS)),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/appointments\/[^/]+\/records\/[^/]+\/photos$/,
    handler: authenticated((ctx, res) => {
      const appointmentId = segment(ctx.path, -4);
      const recordId = segment(ctx.path, -2);
      if (!APPOINTMENT_STATES[appointmentId] || !RECORD_STATES[recordId]) return notFound(res);

      return requireFields(["type", "photos"], (_inner, response) => {
        if (RECORD_BY_APPOINTMENT[appointmentId] !== recordId) return notFound(response);
        if (RECORD_STATES[recordId] === "finalized") return immutableRecord(response);

        return ok(response, MEDICAL_RECORD, 201);
      })(ctx, res);
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/appointments\/[^/]+\/records$/,
    handler: authenticated((ctx, res) => {
      const appointmentId = segment(ctx.path, -2);
      const state = APPOINTMENT_STATES[appointmentId];
      if (!state) return notFound(res);

      return requireFields(["notes"], ({ body }, response) => {
        if (state !== "in_progress" && state !== "completed") {
          return invalidField(
            response,
            "appointment",
            "O prontuário só pode ser criado com o atendimento em andamento ou concluído.",
          );
        }
        const existing = RECORD_BY_APPOINTMENT[appointmentId];
        if (existing) {
          return conflict(
            response,
            RECORD_STATES[existing] === "finalized"
              ? "Este atendimento já possui prontuário finalizado; adicione um adendo."
              : "Este atendimento já possui prontuário em rascunho; edite o registro existente.",
          );
        }
        return ok(
          response,
          {
            ...created(MEDICAL_RECORD, body),
            id: IDS.recordCreated,
            status: "draft",
            finalized_at: null,
            addenda: [],
          },
          201,
        );
      })(ctx, res);
    }),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/records\/[^/]+$/,
    handler: authenticated((ctx, res) => {
      const recordId = segment(ctx.path, -1);
      const state = RECORD_STATES[recordId];
      if (!state) return notFound(res);

      return requireFields(["notes"], ({ body }, response) => {
        if (state === "finalized") return immutableRecord(response);

        const entry = TIMELINE.find((item) => item.id === recordId);
        return ok(response, {
          ...created(MEDICAL_RECORD, body),
          id: recordId,
          appointment_id: entry?.appointment_id ?? MEDICAL_RECORD.appointment_id,
          status: "draft",
          finalized_at: null,
          addenda: [],
        });
      })(ctx, res);
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/records\/[^/]+\/finalize$/,
    handler: authenticated(({ path }, res) => {
      const state = RECORD_STATES[segment(path, -2)];
      if (!state) return notFound(res);
      if (state === "finalized") return immutableRecord(res);

      return ok(res, { ...MEDICAL_RECORD, status: "finalized" });
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/records\/[^/]+\/addenda$/,
    handler: authenticated((ctx, res) => {
      const state = RECORD_STATES[segment(ctx.path, -2)];
      if (!state) return notFound(res);

      return requireFields(["notes"], ({ body }, response) => {
        if (state === "draft") {
          return invalidField(
            response,
            "record",
            "Adendos só podem ser adicionados a prontuários finalizados.",
          );
        }
        return ok(response, created(ADDENDUM_ON_CREATE, body), 201);
      })(ctx, res);
    }),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/privacy\/requests\/clients\/[^/]+$/,
    handler: authenticated((ctx, res) => {
      if (!CLIENTS.some((client) => client.id === segment(ctx.path, -1))) return notFound(res);

      return guard(PRIVACY_MANAGERS, (_inner, response) => ok(response, PRIVACY_REQUESTS))(ctx, res);
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/privacy\/requests\/[^/]+\/export$/,
    handler: authenticated((ctx, res) => {
      if (!PRIVACY_REQUEST_IDS.includes(segment(ctx.path, -2))) return notFound(res);

      return guard(PRIVACY_MANAGERS, (_inner, response) => ok(response, PRIVACY_EXPORT))(ctx, res);
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/privacy\/requests\/[^/]+\/anonymize$/,
    handler: authenticated((ctx, res) => {
      if (!PRIVACY_REQUEST_IDS.includes(segment(ctx.path, -2))) return notFound(res);

      const requestId = segment(ctx.path, -2);
      const request = PRIVACY_REQUESTS.find((one) => one.id === requestId) ?? {
        ...PRIVACY_REQUESTS[0],
        id: requestId,
        type: "deletion",
      };

      return guard(PRIVACY_MANAGERS, (_inner, response) =>
        ok(response, { ...request, status: "completed" }),
      )(ctx, res);
    }),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/maintenance-windows\/[^/]+$/,
    handler: guard(["owner", "admin"], ({ path }, res) =>
      MAINTENANCE_WINDOWS.some((window) => window.id === segment(path, -1))
        ? send(res, 204)
        : notFound(res),
    ),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/auth\/sessions\/[^/]+$/,
    handler: authenticated(({ path }, res) =>
      AUTH_SESSIONS.some((session) => session.id === segment(path, -1))
        ? send(res, 204)
        : notFound(res),
    ),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/clients\/[^/]+\/notes$/,
    handler: authenticated(({ path, role }, res) => {
      const clientId = segment(path, -2);
      if (!CLIENTS.some((client) => client.id === clientId)) return notFound(res);

      return ok(
        res,
        clientId === IDS.client ? CLIENT_NOTES.map((note) => presentNote(note, role)) : [],
      );
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/clients\/[^/]+\/notes$/,
    handler: authenticated(({ path, role, body }, res) => {
      if (!CLIENTS.some((client) => client.id === segment(path, -2))) return notFound(res);

      const content = noteContent(body);
      if (typeof content !== "string") return invalid(res, content);

      const now = new Date().toISOString();
      const author = USERS[role as Role];
      return ok(
        res,
        presentNote(
          {
            id: IDS.noteCreated,
            content,
            author_id: author.id,
            author_name: author.name,
            created_at: now,
            updated_at: now,
          },
          role,
        ),
        201,
      );
    }),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/clients\/[^/]+\/notes\/[^/]+$/,
    handler: authenticated(({ path, role, body }, res) => {
      const note = CLIENT_NOTES.find((item) => item.id === segment(path, -1));
      if (!note || segment(path, -3) !== IDS.client) return notFound(res);
      if (!canEditNote(note, role)) {
        return fail(res, 403, "FORBIDDEN", "Só o autor ou a administração altera esta anotação.");
      }

      const content = noteContent(body);
      if (typeof content !== "string") return invalid(res, content);

      return ok(res, presentNote({ ...note, content, updated_at: new Date().toISOString() }, role));
    }),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/clients\/[^/]+\/notes\/[^/]+$/,
    handler: authenticated(({ path, role }, res) => {
      const note = CLIENT_NOTES.find((item) => item.id === segment(path, -1));
      if (!note || segment(path, -3) !== IDS.client) return notFound(res);
      if (!canEditNote(note, role)) {
        return fail(res, 403, "FORBIDDEN", "Só o autor ou a administração altera esta anotação.");
      }

      return send(res, 204);
    }),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/clients\/[^/]+\/documents$/,
    handler: authenticated(({ path, role }, res) => {
      const clientId = segment(path, -2);
      if (!CLIENTS.some((client) => client.id === clientId)) return notFound(res);
      if (clientId !== IDS.client) return ok(res, []);

      return ok(
        res,
        CLIENT_DOCUMENTS.map((document) => ({ ...document, can_delete: canDeleteDocument(document, role) })),
      );
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/clients\/[^/]+\/documents$/,
    handler: authenticated(({ path, role, body }, res) => {
      if (!CLIENTS.some((client) => client.id === segment(path, -2))) return notFound(res);

      const sent = (body ?? {}) as Record<string, string | undefined>;
      const details: Record<string, string[]> = {};
      if (!sent.file) details.file = ["Anexe o arquivo do documento."];
      else if (!/\.(pdf|jpe?g|png)$/i.test(sent.file)) details.file = ["Envie um PDF, JPEG ou PNG."];
      if (!sent.category) details.category = ["O campo category é obrigatório."];
      else if (!DOCUMENT_CATEGORY_LABELS[sent.category]) {
        details.category = ["Categoria inválida. Use consent, exam, prescription ou other."];
      }
      if (sent.name && sent.name.length > 255) details.name = ["O campo name não pode ter mais de 255 caracteres."];
      if (Object.keys(details).length > 0) return invalid(res, details);

      const file = String(sent.file);
      const uploader = USERS[role as Role];
      return ok(
        res,
        {
          id: IDS.documentCreated,
          name: sent.name || file,
          category: sent.category,
          category_label: DOCUMENT_CATEGORY_LABELS[String(sent.category)],
          mime_type: /\.pdf$/i.test(file) ? "application/pdf" : "image/png",
          size: 1024,
          url: `http://localhost/storage/documents/${encodeURIComponent(file)}?signature=e2e`,
          uploaded_by: { id: uploader.id, name: uploader.name },
          can_delete: true,
          created_at: new Date().toISOString(),
        },
        201,
      );
    }),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/clients\/[^/]+\/documents\/[^/]+$/,
    handler: authenticated(({ path, role }, res) => {
      const document = CLIENT_DOCUMENTS.find((item) => item.id === segment(path, -1));
      if (!document || segment(path, -3) !== IDS.client) return notFound(res);
      if (!canDeleteDocument(document, role)) {
        return fail(res, 403, "FORBIDDEN", "Só quem enviou ou a administração exclui este documento.");
      }

      return send(res, 204);
    }),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/clients\/[^/]+\/alerts$/,
    handler: authenticated(({ path }, res) => {
      const clientId = segment(path, -2);
      if (!CLIENTS.some((client) => client.id === clientId)) return notFound(res);

      return ok(res, clientId === IDS.client ? CLIENT_ALERTS : []);
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/v1\/clients\/[^/]+\/alerts$/,
    handler: authenticated(({ path, body }, res) => {
      if (!CLIENTS.some((client) => client.id === segment(path, -2))) return notFound(res);

      const input = alertInput(body);
      if ("details" in input) return invalid(res, input.details);

      return ok(res, presentAlert(IDS.alertCreated, input, new Date().toISOString()), 201);
    }),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/clients\/[^/]+\/alerts\/[^/]+$/,
    handler: authenticated(({ path, body }, res) => {
      const alert = CLIENT_ALERTS.find((item) => item.id === segment(path, -1));
      if (!alert || segment(path, -3) !== IDS.client) return notFound(res);

      const input = alertInput(body);
      if ("details" in input) return invalid(res, input.details);

      return ok(res, presentAlert(alert.id, input, alert.created_at));
    }),
  },
  {
    method: "DELETE",
    pattern: /^\/api\/v1\/clients\/[^/]+\/alerts\/[^/]+$/,
    handler: authenticated(({ path }, res) =>
      segment(path, -3) === IDS.client && CLIENT_ALERTS.some((alert) => alert.id === segment(path, -1))
        ? send(res, 204)
        : notFound(res),
    ),
  },
  {
    method: "PUT",
    pattern: /^\/api\/v1\/appointments\/[^/]+$/,
    handler: guard(
      SCHEDULING,
      requireFields(
        ["professional_id", "procedure_id", "room_id", "starts_at"],
        ({ body }, res) => ok(res, created(APPOINTMENTS[0], body)),
      ),
    ),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/appointments\/[^/]+\/cancel$/,
    handler: guard(
      SCHEDULING,
      requireFields(["reason"], ({ path, body }, res) => {
        const id = segment(path, -2);
        const state = APPOINTMENT_STATES[id];
        if (!state) return notFound(res);
        if (state !== "pending" && state !== "upcoming" && state !== "confirmed") {
          return invalidStatus(
            res,
            "Apenas agendamentos pendentes ou confirmados podem ser cancelados.",
          );
        }
        const { reason } = (body ?? {}) as { reason?: string };
        return ok(res, cancelledAppointment(id, reason ?? ""));
      }),
    ),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/appointments\/[^/]+\/confirm$/,
    handler: guard(SCHEDULING, ({ path }, res) => {
      const id = segment(path, -2);
      const state = APPOINTMENT_STATES[id];
      if (!state) return notFound(res);
      // A confirmação não olha o horário: só o pendente pode ser confirmado.
      if (state !== "pending" && state !== "upcoming") {
        return invalidStatus(res, "Apenas agendamentos pendentes podem ser confirmados.");
      }
      return ok(res, appointmentWithStatus(id, "confirmed"));
    }),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/appointments\/[^/]+\/no-show$/,
    handler: guard(SCHEDULING, ({ path }, res) => {
      const id = segment(path, -2);
      const state = APPOINTMENT_STATES[id];
      if (!state) return notFound(res);
      if (state !== "pending" && state !== "confirmed" && state !== "upcoming") {
        return invalidStatus(
          res,
          "Apenas agendamentos pendentes ou confirmados podem ser marcados como falta.",
        );
      }
      if (state === "upcoming") {
        return invalidStatus(
          res,
          "Só é possível marcar falta depois do horário de início do atendimento.",
        );
      }
      return ok(res, appointmentWithStatus(id, "no_show"));
    }),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/appointments\/[^/]+\/check-in$/,
    handler: guard(SCHEDULING_OR_PROFESSIONAL, ({ path }, res) => {
      const id = segment(path, -2);
      const state = APPOINTMENT_STATES[id];
      if (!state) return notFound(res);
      if (state !== "pending" && state !== "upcoming" && state !== "confirmed") {
        return invalidStatus(
          res,
          "Apenas agendamentos pendentes ou confirmados podem iniciar atendimento.",
        );
      }
      return ok(res, appointmentWithStatus(id, "in_progress"));
    }),
  },
];

function fieldsFromMultipart(rawText: string, contentType: string): Record<string, string> {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  if (!boundary) return {};

  const separator = `--${boundary[1] ?? boundary[2]}`;
  const fields: Record<string, string> = {};

  for (const part of rawText.split(separator)) {
    const name = /name="([^"]+)"/i.exec(part);
    if (!name) continue;

    const filename = /filename="([^"]*)"/i.exec(part);
    if (filename && !filename[1]) continue;

    const field = name[1].replace(/\[\]$/, "");
    fields[field] = filename
      ? filename[1]
      : part.split(/\r?\n\r?\n/).slice(1).join("\n\n").replace(/\r?\n$/, "");
  }

  return fields;
}

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      if (chunks.length === 0) return resolve(undefined);
      const rawText = Buffer.concat(chunks).toString("utf8");

      const contentType = (req.headers["content-type"] ?? "").toString();
      const kind = contentType.toLowerCase();

      if (kind.includes("/json") || kind.includes("+json")) {
        try {
          return resolve(JSON.parse(rawText));
        } catch {
          return resolve(rawText);
        }
      }

      if (kind.includes("x-www-form-urlencoded")) {
        return resolve(Object.fromEntries(new URLSearchParams(rawText)));
      }

      if (kind.includes("multipart/form-data")) {
        return resolve(fieldsFromMultipart(rawText, contentType));
      }

      resolve(undefined);
    });
  });
}

const inventory = [
  ...Object.keys(routes),
  ...dynamicRoutes.map(
    (route) => `${route.method} ${route.pattern.source.replace(/\\\//g, "/").replace(/\[\^\/\]\+/g, ":id").replace(/\\\./g, ".").replace(/[\^$]/g, "")}`,
  ),
].filter((key) => key.includes("/api/v1/"));

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const method = (req.method ?? "GET").toUpperCase();
  const pathname = url.pathname.replace(/\/$/, "") || "/";
  const key = `${method} ${pathname}`;

  // Espelho dos headers recebidos: é o único jeito de um teste afirmar o que o
  // backend enxerga depois que o proxy BFF filtra o que veio do cliente.
  if (pathname === "/api/v1/echo-headers") {
    return send(res, 200, { data: { headers: req.headers } });
  }

  const handler =
    routes[key] ??
    dynamicRoutes.find((r) => r.method === method && r.pattern.test(pathname))?.handler;
  if (!handler) {
    return fail(res, 404, "NOT_FOUND", `Rota não mapeada no stub: ${key}`);
  }

  const ctx: Ctx = {
    role: roleFromAuthHeader(req.headers["authorization"]),
    fault: faultFromAuthHeader(req.headers["authorization"]),
    permissions: permissionsFromAuthHeader(req.headers["authorization"]),
    onboarding: onboardingSessionFrom(req.headers["authorization"]),
    body: method === "GET" || method === "HEAD" ? undefined : await readBody(req),
    search: url.searchParams,
    path: pathname,
    headers: req.headers,
  };
  handler(ctx, res);
});

server.listen(PORT, () => {
  console.log(`[e2e-stub] ouvindo em http://localhost:${PORT}`);
});
