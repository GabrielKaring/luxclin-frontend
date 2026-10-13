/** @jest-environment node */

import { jsonResponse } from "../../../../tests/support/fetch";
import { DEFAULT_WAIT_SECONDS, waitMessage } from "@/shared/lib/throttle";
import { CheckoutError, checkoutError, checkoutUrl } from "./checkout";

const MISSING_DOCUMENT = "Complete o CNPJ nos dados da clínica antes de assinar";
const ACTIVE_SUBSCRIPTION =
  "Sua clínica já tem uma assinatura em andamento. Se o pagamento estiver pendente, o cartão será cobrado de novo automaticamente; se a cobrança continuar falhando, você poderá assinar de novo.";
const GATEWAY_DOWN = "Não foi possível abrir o pagamento agora. Tente de novo.";
const GENERIC = "Não foi possível iniciar a assinatura. Tente de novo.";

describe("checkoutError", () => {
  it.each([
    {
      when: "422 com details.document",
      response: () =>
        jsonResponse(422, { code: "VALIDATION_ERROR", message: "Dados inválidos.", details: { document: ["A clínica precisa de CNPJ."] } }),
      message: MISSING_DOCUMENT,
      linksClinicData: true,
    },
    {
      when: "422 de outro campo",
      response: () =>
        jsonResponse(422, { code: "VALIDATION_ERROR", message: "Dados inválidos.", details: { interval: ["O ciclo informado é inválido."] } }),
      message: "O ciclo informado é inválido.",
      linksClinicData: false,
    },
    {
      when: "409 RESOURCE_CONFLICT",
      response: () => jsonResponse(409, { code: "RESOURCE_CONFLICT", message: "Conflito." }),
      message: ACTIVE_SUBSCRIPTION,
      linksClinicData: false,
    },
    {
      when: "422 com code RESOURCE_CONFLICT",
      response: () => jsonResponse(422, { code: "RESOURCE_CONFLICT", message: "Conflito." }),
      message: ACTIVE_SUBSCRIPTION,
      linksClinicData: false,
    },
    {
      when: "503 SERVICE_UNAVAILABLE",
      response: () => jsonResponse(503, { code: "SERVICE_UNAVAILABLE", message: "Gateway fora." }),
      message: GATEWAY_DOWN,
      linksClinicData: false,
    },
    {
      when: "503 sem corpo",
      response: () => jsonResponse(503),
      message: GATEWAY_DOWN,
      linksClinicData: false,
    },
    {
      when: "429 com Retry-After",
      response: () => jsonResponse(429, { code: "TOO_MANY_REQUESTS" }, { "Retry-After": "30" }),
      message: waitMessage(30),
      linksClinicData: false,
    },
    {
      when: "429 sem Retry-After",
      response: () => jsonResponse(429, { code: "TOO_MANY_REQUESTS" }),
      message: waitMessage(DEFAULT_WAIT_SECONDS),
      linksClinicData: false,
    },
    {
      when: "500",
      response: () => jsonResponse(500, { code: "SERVER_ERROR", message: "Erro." }),
      message: GENERIC,
      linksClinicData: false,
    },
  ])("traduz o $when na mensagem certa", async ({ response, message, linksClinicData }) => {
    const error = await checkoutError(response());

    expect(error.message).toContain(message);
    expect(error.missingClinicDocument).toBe(linksClinicData);
  });
});

describe("checkoutUrl", () => {
  it.each([
    { when: "usa um esquema que não é http(s)", body: { data: { checkout_url: "javascript:alert(1)" } } },
    { when: "não vem na resposta", body: { data: {} } },
  ])("recusa a URL de pagamento que $when", ({ body }) => {
    expect(() => checkoutUrl(body)).toThrow(new CheckoutError(GATEWAY_DOWN));
  });
});
