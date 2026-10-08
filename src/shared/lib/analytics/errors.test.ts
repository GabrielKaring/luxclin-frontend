/** @jest-environment node */
import { HttpLoadError } from "@/shared/lib/http-error";
import { analyticsLoadError, isRecommendationNotFound } from "./errors";

function response(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(body === undefined ? "" : JSON.stringify(body), { status, headers });
}

describe("analyticsLoadError", () => {
  test("NOT_FOUND, ou 404 sem code, é falta de dados; 404 com outro code não é", async () => {
    expect(isRecommendationNotFound(await analyticsLoadError(response(422, { code: "NOT_FOUND" }), "x"))).toBe(true);
    expect(isRecommendationNotFound(await analyticsLoadError(response(404, undefined), "x"))).toBe(true);
    expect(isRecommendationNotFound(await analyticsLoadError(response(404, { code: "FORBIDDEN" }), "x"))).toBe(false);
  });

  test("o resto vira erro de carga com a mensagem, o code e o Retry-After da resposta", async () => {
    const error = await analyticsLoadError(
      response(429, { code: "TOO_MANY_REQUESTS" }, { "Retry-After": "30" }),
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
