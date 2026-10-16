/** @jest-environment node */
import { HttpLoadError } from "@/shared/lib/http-error";
import { jsonResponse } from "../../../../tests/support/fetch";
import {
  analyticsLoadError,
  isRecommendationNotFound,
  isRecommendationRejected,
  isRecommendationUnavailable,
} from "./errors";

describe("analyticsLoadError", () => {
  test("NOT_FOUND, ou 404 sem code, é falta de dados; 404 com outro code não é", async () => {
    expect(isRecommendationNotFound(await analyticsLoadError(jsonResponse(422, { code: "NOT_FOUND" }), "x"))).toBe(true);
    expect(isRecommendationNotFound(await analyticsLoadError(jsonResponse(404), "x"))).toBe(true);
    expect(isRecommendationNotFound(await analyticsLoadError(jsonResponse(404, { code: "FORBIDDEN" }), "x"))).toBe(false);
  });

  test("o resto vira erro de carga com a mensagem, o code e o Retry-After da resposta", async () => {
    const error = await analyticsLoadError(
      jsonResponse(429, { code: "TOO_MANY_REQUESTS" }, { "Retry-After": "30" }),
      "Não foi possível carregar as recomendações.",
    );

    expect(error).toBeInstanceOf(HttpLoadError);
    expect(error).toMatchObject({
      status: 429,
      code: "TOO_MANY_REQUESTS",
      retryAfterSeconds: 30,
      message: "Não foi possível carregar as recomendações.",
    });
  });
});

describe("serviço indisponível e recorte recusado", () => {
  test("são reconhecidos pelo code da resposta, que vence o status", async () => {
    const unavailable = await analyticsLoadError(jsonResponse(500, { code: "SERVICE_UNAVAILABLE" }), "x");
    const rejected = await analyticsLoadError(jsonResponse(400, { code: "VALIDATION_ERROR" }), "x");
    const otherOn503 = await analyticsLoadError(jsonResponse(503, { code: "TOO_MANY_REQUESTS" }), "x");
    const otherOn422 = await analyticsLoadError(jsonResponse(422, { code: "FORBIDDEN" }), "x");

    expect([isRecommendationUnavailable(unavailable), isRecommendationRejected(unavailable)]).toEqual([true, false]);
    expect([isRecommendationUnavailable(rejected), isRecommendationRejected(rejected)]).toEqual([false, true]);
    expect(isRecommendationUnavailable(otherOn503)).toBe(false);
    expect(isRecommendationRejected(otherOn422)).toBe(false);
  });
});
