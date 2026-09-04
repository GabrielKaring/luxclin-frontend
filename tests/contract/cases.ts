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
  readonly expectedStatus: number;
  readonly expectedCode?: string;
};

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
];

export const CASES: readonly ContractCase[] = [
  ...NO_AUTH,
  ...VALIDATION,
  ...NON_JSON_CONTENT_TYPE,
  ...FORM_CONTENT_TYPES,
  ...AGENDA,
  ...FORBIDDEN,
];
