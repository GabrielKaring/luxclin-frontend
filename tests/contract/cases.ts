import type { Role } from "../e2e/stub/fixtures";

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

export type ContractCase = {
  readonly name: string;
  readonly method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  readonly path: string;
  readonly role: Role | null;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly omitContentType?: boolean;
  readonly rawBody?: { readonly contentType: string; readonly payload: string };
  readonly form?: () => FormData;
  readonly expectedStatus: number;
  readonly expectedCode?: string;
};

const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function photoUpload(): FormData {
  const form = new FormData();
  form.append("type", "before");
  form.append("photos[]", new Blob([Buffer.from(PNG, "base64")], { type: "image/png" }), "foto.png");
  return form;
}

const PHOTO_UPLOAD_WITHOUT_FIELDS = {
  contentType: "multipart/form-data; boundary=----WebKitFormBoundaryFoto123",
  payload:
    "------WebKitFormBoundaryFoto123\r\n" +
    'Content-Disposition: form-data; name="momento"\r\n\r\n' +
    "before\r\n------WebKitFormBoundaryFoto123\r\n" +
    'Content-Disposition: form-data; name="observacao"\r\n\r\n' +
    "sem arquivo\r\n------WebKitFormBoundaryFoto123--\r\n",
} as const;

const NO_AUTH: ContractCase[] = [
  {
    name: "agendamento sem autenticação",
    method: "POST",
    path: "/api/v1/appointments",
    role: null,
    body: {},
    expectedStatus: 401,
    expectedCode: "UNAUTHENTICATED",
  },
];

const VALIDATION: ContractCase[] = [
  {
    name: "cliente sem nenhum campo",
    method: "POST",
    path: "/api/v1/clients",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "procedimento sem nenhum campo",
    method: "POST",
    path: "/api/v1/procedures",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "sala sem nenhum campo",
    method: "POST",
    path: "/api/v1/rooms",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "equipamento sem nenhum campo",
    method: "POST",
    path: "/api/v1/equipment",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "usuário sem nenhum campo",
    method: "POST",
    path: "/api/v1/users",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
];

const NON_JSON_CONTENT_TYPE: ContractCase[] = [
  {
    name: "cliente com Content-Type text/plain",
    method: "POST",
    path: "/api/v1/clients",
    role: "admin",
    body: { name: "Contrato", phone: "(11) 90000-0000" },
    omitContentType: true,
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
];

const FORBIDDEN: ContractCase[] = [
  {
    name: "profissional tentando criar usuário",
    method: "POST",
    path: "/api/v1/users",
    role: "professional",
    body: {},
    expectedStatus: 403,
    expectedCode: "FORBIDDEN",
  },
  {
    name: "profissional tentando criar cliente",
    method: "POST",
    path: "/api/v1/clients",
    role: "professional",
    body: {},
    expectedStatus: 403,
    expectedCode: "FORBIDDEN",
  },
  {
    name: "profissional tentando criar procedimento",
    method: "POST",
    path: "/api/v1/procedures",
    role: "professional",
    body: {},
    expectedStatus: 403,
    expectedCode: "FORBIDDEN",
  },
  {
    name: "profissional tentando criar sala",
    method: "POST",
    path: "/api/v1/rooms",
    role: "professional",
    body: {},
    expectedStatus: 403,
    expectedCode: "FORBIDDEN",
  },
  {
    name: "profissional tentando criar equipamento",
    method: "POST",
    path: "/api/v1/equipment",
    role: "professional",
    body: {},
    expectedStatus: 403,
    expectedCode: "FORBIDDEN",
  },
];

const FORM_CONTENT_TYPES: ContractCase[] = [
  {
    name: "cliente por form-urlencoded",
    method: "POST",
    path: "/api/v1/clients",
    role: "admin",
    rawBody: {
      contentType: "application/x-www-form-urlencoded",
      payload: "full_name=Maria&phone=11999999999",
    },
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "cliente por multipart, com boundary do navegador",
    method: "POST",
    path: "/api/v1/clients",
    role: "admin",
    rawBody: {
      contentType: "multipart/form-data; boundary=----WebKitFormBoundaryAbC123xYz",
      payload:
        "------WebKitFormBoundaryAbC123xYz\r\n" +
        'Content-Disposition: form-data; name="full_name"\r\n\r\n' +
        "Maria\r\n------WebKitFormBoundaryAbC123xYz\r\n" +
        'Content-Disposition: form-data; name="phone"\r\n\r\n' +
        "11999999999\r\n------WebKitFormBoundaryAbC123xYz--\r\n",
    },
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
];

const AGENDA: ContractCase[] = [
  {
    name: "agendamento sem nenhum campo",
    method: "POST",
    path: "/api/v1/appointments",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "profissional tentando criar agendamento",
    method: "POST",
    path: "/api/v1/appointments",
    role: "professional",
    body: {},
    expectedStatus: 403,
    expectedCode: "FORBIDDEN",
  },
  {
    name: "edição de agendamento sem nenhum campo",
    method: "PUT",
    path: `/api/v1/appointments/${UNKNOWN_ID}`,
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "cancelamento sem motivo",
    method: "PATCH",
    path: `/api/v1/appointments/${UNKNOWN_ID}/cancel`,
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "confirmação de agendamento que não existe",
    method: "PATCH",
    path: `/api/v1/appointments/${UNKNOWN_ID}/confirm`,
    role: "admin",
    body: {},
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "chegada de agendamento que não existe",
    method: "PATCH",
    path: `/api/v1/appointments/${UNKNOWN_ID}/check-in`,
    role: "admin",
    body: {},
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "profissional tentando cancelar agendamento",
    method: "PATCH",
    path: `/api/v1/appointments/${UNKNOWN_ID}/cancel`,
    role: "professional",
    body: { reason: "contrato" },
    expectedStatus: 403,
    expectedCode: "FORBIDDEN",
  },
  {
    name: "profissional dá chegada em agendamento que não existe",
    method: "PATCH",
    path: `/api/v1/appointments/${UNKNOWN_ID}/check-in`,
    role: "professional",
    body: {},
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "falta de agendamento que não existe",
    method: "PATCH",
    path: `/api/v1/appointments/${UNKNOWN_ID}/no-show`,
    role: "admin",
    body: {},
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "falta em atendimento já em andamento",
    method: "PATCH",
    path: "/api/v1/appointments/{openAppointment}/no-show",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "falta antes do horário de início",
    method: "PATCH",
    path: "/api/v1/appointments/{upcomingAppointment}/no-show",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
];

const PRONTUARIO: ContractCase[] = [
  {
    name: "prontuário em atendimento que não existe",
    method: "POST",
    path: `/api/v1/appointments/${UNKNOWN_ID}/records`,
    role: "admin",
    body: {},
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "prontuário sem evolução clínica",
    method: "POST",
    path: "/api/v1/appointments/{openAppointment}/records",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "prontuário em atendimento que ainda não começou",
    method: "POST",
    path: "/api/v1/appointments/{upcomingAppointment}/records",
    role: "admin",
    body: { notes: "Evolução do contrato." },
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "segundo prontuário quando o existente já foi finalizado",
    method: "POST",
    path: "/api/v1/appointments/{finalizedAppointment}/records",
    role: "admin",
    body: { notes: "Evolução do contrato." },
    expectedStatus: 409,
    expectedCode: "RESOURCE_CONFLICT",
  },
  {
    name: "segundo prontuário no mesmo atendimento",
    method: "POST",
    path: "/api/v1/appointments/{recordedAppointment}/records",
    role: "admin",
    body: { notes: "Evolução do contrato." },
    expectedStatus: 409,
    expectedCode: "RESOURCE_CONFLICT",
  },
  {
    name: "edição de prontuário que não existe",
    method: "PUT",
    path: `/api/v1/records/${UNKNOWN_ID}`,
    role: "admin",
    body: {},
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "edição de rascunho sem evolução clínica",
    method: "PUT",
    path: "/api/v1/records/{draftRecord}",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "edição de prontuário finalizado",
    method: "PUT",
    path: "/api/v1/records/{finalizedRecord}",
    role: "admin",
    body: { notes: "Evolução do contrato." },
    expectedStatus: 409,
    expectedCode: "RESOURCE_CONFLICT",
  },
  {
    name: "finalização de prontuário que não existe",
    method: "POST",
    path: `/api/v1/records/${UNKNOWN_ID}/finalize`,
    role: "admin",
    body: {},
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "finalização de prontuário já finalizado",
    method: "POST",
    path: "/api/v1/records/{finalizedRecord}/finalize",
    role: "admin",
    body: {},
    expectedStatus: 409,
    expectedCode: "RESOURCE_CONFLICT",
  },
  {
    name: "adendo em prontuário que não existe",
    method: "POST",
    path: `/api/v1/records/${UNKNOWN_ID}/addenda`,
    role: "admin",
    body: {},
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "adendo sem evolução clínica",
    method: "POST",
    path: "/api/v1/records/{finalizedRecord}/addenda",
    role: "admin",
    body: {},
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "adendo em prontuário ainda em rascunho",
    method: "POST",
    path: "/api/v1/records/{draftRecord}/addenda",
    role: "admin",
    body: { notes: "Adendo do contrato." },
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "foto em atendimento que não existe",
    method: "POST",
    path: `/api/v1/appointments/${UNKNOWN_ID}/records/{draftRecord}/photos`,
    role: "admin",
    rawBody: PHOTO_UPLOAD_WITHOUT_FIELDS,
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "foto em prontuário que não existe",
    method: "POST",
    path: `/api/v1/appointments/{recordedAppointment}/records/${UNKNOWN_ID}/photos`,
    role: "admin",
    rawBody: PHOTO_UPLOAD_WITHOUT_FIELDS,
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "foto sem tipo e sem arquivo",
    method: "POST",
    path: "/api/v1/appointments/{recordedAppointment}/records/{draftRecord}/photos",
    role: "admin",
    rawBody: PHOTO_UPLOAD_WITHOUT_FIELDS,
    expectedStatus: 422,
    expectedCode: "VALIDATION_ERROR",
  },
  {
    name: "foto com atendimento e prontuário de pares diferentes",
    method: "POST",
    path: "/api/v1/appointments/{recordedAppointment}/records/{finalizedRecord}/photos",
    role: "admin",
    form: photoUpload,
    expectedStatus: 404,
    expectedCode: "NOT_FOUND",
  },
  {
    name: "foto em prontuário já finalizado",
    method: "POST",
    path: "/api/v1/appointments/{finalizedAppointment}/records/{finalizedRecord}/photos",
    role: "admin",
    form: photoUpload,
    expectedStatus: 409,
    expectedCode: "RESOURCE_CONFLICT",
  },
];

export const CASES: readonly ContractCase[] = [
  ...NO_AUTH,
  ...VALIDATION,
  ...NON_JSON_CONTENT_TYPE,
  ...FORM_CONTENT_TYPES,
  ...AGENDA,
  ...PRONTUARIO,
  ...FORBIDDEN,
];
