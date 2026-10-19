import type { Event } from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent, scrubUrl } from "./sentry-scrub";

const PATIENT_UUID = "3f2b8c1e-9a4d-4e6f-b1c2-7d8e9f0a1b2c";

describe("scrubUrl", () => {
  test("troca segmento numérico ou uuid por :id e descarta query e fragmento, sem mexer em segmento que mistura letra e dígito", () => {
    expect(scrubUrl(`http://app.test/api/v1/patients/77/records/${PATIENT_UUID}?search=Maria&token=abc#nota`)).toBe(
      "http://app.test/api/v1/patients/:id/records/:id",
    );
    expect(scrubUrl("/clinics/12a/v2/users/9")).toBe("/clinics/12a/v2/users/:id");
  });

  test("uuid em maiúsculas também vira :id", () => {
    expect(scrubUrl(`/records/${PATIENT_UUID.toUpperCase()}/files`)).toBe("/records/:id/files");
  });

  test("segmento com formato de uuid mas bloco de tamanho errado fica como está", () => {
    expect(scrubUrl("/records/3f2b8c1e-9a4d-4e6f1-b1c2-7d8e9f0a1b2c")).toBe(
      "/records/3f2b8c1e-9a4d-4e6f1-b1c2-7d8e9f0a1b2c",
    );
    expect(scrubUrl("/records/3f2b8c1e-9a4d-4e6f-b1c2-c3d4-7d8e9f0a1b2c")).toBe(
      "/records/3f2b8c1e-9a4d-4e6f-b1c2-c3d4-7d8e9f0a1b2c",
    );
  });
});

describe("scrubEvent", () => {
  test("a requisição fica só com método e URL limpa, sem cookies, headers, query, corpo nem usuário", () => {
    const event: Event = {
      user: { id: "42", email: "ana@clinica.test", ip_address: "203.0.113.7" },
      request: {
        method: "POST",
        url: "http://app.test/patients/77?cpf=12345678900",
        query_string: "cpf=12345678900",
        cookies: { luxclin_session: "sessao-secreta" },
        headers: { cookie: "luxclin_session=sessao-secreta", authorization: "Bearer segredo" },
        data: { name: "Ana", cpf: "12345678900" },
      },
    };

    const scrubbed = scrubEvent(event);

    expect(scrubbed.user).toBeUndefined();
    expect(scrubbed.request).toEqual({ method: "POST", url: "http://app.test/patients/:id" });
  });

  test("chave sensível sai de contexts, extra e tags em qualquer nível, e caminho em request_path vira :id", () => {
    const scrubbed = scrubEvent({
      contexts: {
        nextjs: { request_path: "/patients/77/edit", route_type: "render" },
        auth: { session: { access_token: "a1", refresh_token: "r1", Authorization: "Bearer segredo" } },
      },
      extra: { cookie: "luxclin_session=sessao-secreta", search: "Maria", attempt: 2 },
      tags: { token: "abc", request_path: `/records/${PATIENT_UUID}`, method: "GET" },
    });

    expect(scrubbed.contexts).toEqual({
      nextjs: { request_path: "/patients/:id/edit", route_type: "render" },
      auth: { session: {} },
    });
    expect(scrubbed.extra).toEqual({ attempt: 2 });
    expect(scrubbed.tags).toEqual({ request_path: "/records/:id", method: "GET" });
  });

  test("token e search em texto livre de mensagem, exceção e transação saem filtrados", () => {
    const scrubbed = scrubEvent({
      message: "falhou em /reset-password?token=abc123&step=2",
      transaction: "GET /patients/77?search=Maria",
      exception: { values: [{ type: "Error", value: "GET /patients?search=Maria%20Silva falhou" }] },
    });

    expect(scrubbed.message).toBe("falhou em /reset-password?token=[Filtered]&step=2");
    expect(scrubbed.transaction).toBe("GET /patients/:id");
    expect(scrubbed.exception?.values?.[0].value).toBe("GET /patients?search=[Filtered] falhou");
  });
});

describe("scrubBreadcrumb", () => {
  test("breadcrumb http fica com a URL limpa e sem query nem fragmento nos dados", () => {
    const scrubbed = scrubBreadcrumb({
      category: "http",
      type: "http",
      data: {
        url: "http://api.interna:8000/api/v1/patients/77?search=Maria",
        method: "GET",
        status_code: 200,
        "http.query": "?search=Maria",
        "http.fragment": "#nota",
      },
    });

    expect(scrubbed.data).toEqual({
      url: "http://api.interna:8000/api/v1/patients/:id",
      method: "GET",
      status_code: 200,
    });
  });
});
