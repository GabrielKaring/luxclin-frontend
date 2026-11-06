/** @jest-environment node */

import { jsonResponse } from "../../../tests/support/fetch";
import { NetworkError } from "@/shared/api/client";
import {
  accessRestriction,
  failureMessage,
  HttpLoadError,
  httpLoadError,
  isAccessDenied,
  isAutoRetryable,
  isForbidden,
  isUserRetryable,
  PayloadError,
  TERMINAL_MESSAGE,
} from "./http-error";

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "financial",
  required_plan: "profissional",
};

const CLINIC_BLOCKED_BODY = {
  error: true,
  code: "CLINIC_ACCESS_BLOCKED",
  message:
    "O acesso da clínica está bloqueado até a assinatura ser regularizada. Os dados seguem guardados e podem ser exportados.",
  status: "blocked",
};

const SUBSCRIPTION_INACTIVE_BODY = {
  error: true,
  code: "SUBSCRIPTION_INACTIVE",
  message: "A assinatura da clínica está suspensa.",
  status: "suspended",
  blocked_at: "2026-11-20T12:00:00.000000Z",
};

const TRIAL_EXPIRED_BODY = {
  error: true,
  code: "TRIAL_EXPIRED",
  message: "O teste gratuito terminou.",
  deletion_at: "2026-11-27T12:00:00.000000Z",
};

describe("retentativa", () => {
  test.each([
    ["429 deixa o usuário tentar de novo, mas não repete sozinho", new HttpLoadError(429, "x"), true, false],
    ["408 repete pelo usuário e automaticamente", new HttpLoadError(408, "x"), true, true],
    ["5xx repete pelo usuário e automaticamente", new HttpLoadError(503, "x"), true, true],
    ["outro 4xx não repete", new HttpLoadError(422, "x"), false, false],
    ["resposta ilegível nunca repete", new PayloadError("x"), false, false],
    ["erro desconhecido, como falha de rede, sempre repete", new TypeError("Failed to fetch"), true, true],
    ["erro de rede do cliente da API sempre repete", new NetworkError(new TypeError("Failed to fetch")), true, true],
  ])("%s", (_regra, error, user, auto) => {
    expect(isUserRetryable(error)).toBe(user);
    expect(isAutoRetryable(error)).toBe(auto);
  });
});

describe("isForbidden", () => {
  test("decide pelo code quando a resposta traz um, e pelo status 403 quando não traz", () => {
    expect(isForbidden(new HttpLoadError(403, "x", undefined, "FORBIDDEN"))).toBe(true);
    expect(isForbidden(new HttpLoadError(403, "x", undefined, "ONBOARDING_INCOMPLETE"))).toBe(false);
    expect(isForbidden(new HttpLoadError(403, "x"))).toBe(true);
    expect(isForbidden(new HttpLoadError(404, "x"))).toBe(false);
  });
});

describe("failureMessage", () => {
  test("mostra a mensagem da resposta ilegível, a terminal para erro sem retentativa e nada para erro retentável comum", () => {
    expect(failureMessage(new PayloadError("Resposta inesperada do servidor."))).toBe(
      "Resposta inesperada do servidor.",
    );
    expect(failureMessage(new HttpLoadError(422, "x"))).toBe(TERMINAL_MESSAGE);
    expect(failureMessage(new HttpLoadError(503, "x"))).toBeUndefined();
  });

  test("429 mostra a espera informada pelo servidor, ou 60 segundos quando ele não informa", () => {
    expect(failureMessage(new HttpLoadError(429, "x", 90))).toBe(
      "Muitas requisições em pouco tempo. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
    );
    expect(failureMessage(new HttpLoadError(429, "x"))).toBe(
      "Muitas requisições em pouco tempo. Aguarde 1 minuto antes de tentar de novo.",
    );
  });
});

describe("httpLoadError", () => {
  test("lê o code e os metadados do topo do corpo de erro", async () => {
    const plan = await httpLoadError(jsonResponse(403, PLAN_UPGRADE_BODY), "Erro ao carregar.");
    const inactive = await httpLoadError(jsonResponse(403, SUBSCRIPTION_INACTIVE_BODY), "x");
    const expired = await httpLoadError(jsonResponse(403, TRIAL_EXPIRED_BODY), "x");

    expect(plan).toMatchObject({ status: 403, message: "Erro ao carregar.", code: "PLAN_UPGRADE_REQUIRED" });
    expect(plan.meta).toMatchObject({ module: "financial", requiredPlan: "profissional" });
    expect(inactive.meta).toMatchObject({ accessStatus: "suspended", blockedAt: "2026-11-20T12:00:00.000000Z" });
    expect(expired.meta).toMatchObject({ deletionAt: "2026-11-27T12:00:00.000000Z" });
  });

  test("403 sem corpo legível vira erro sem code, ainda tratado como sem permissão", async () => {
    const error = await httpLoadError(new Response("<html>Forbidden</html>", { status: 403 }), "x");

    expect(error.status).toBe(403);
    expect(error.code).toBeUndefined();
    expect(isForbidden(error)).toBe(true);
  });
});

describe("restrição de acesso", () => {
  test.each([
    ["FORBIDDEN é sem permissão", { code: "FORBIDDEN", message: "Acesso negado." }, true, null],
    ["403 sem code é sem permissão", { message: "Acesso negado." }, true, null],
    [
      "PLAN_UPGRADE_REQUIRED é restrição de plano com módulo e plano exigido",
      PLAN_UPGRADE_BODY,
      false,
      { kind: "plan", module: "financial", requiredPlan: "profissional" },
    ],
    ["CLINIC_ACCESS_BLOCKED é bloqueio da clínica", CLINIC_BLOCKED_BODY, false, { kind: "blocked" }],
  ])("%s", async (_regra, body, forbidden, restriction) => {
    const error = await httpLoadError(jsonResponse(403, body), "x");

    expect(isForbidden(error)).toBe(forbidden);
    expect(accessRestriction(error)).toEqual(restriction);
    expect(isAccessDenied(error)).toBe(true);
  });
});
