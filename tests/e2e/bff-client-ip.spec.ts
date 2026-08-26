import { isIP } from "node:net";
import { expect, test, type APIRequestContext } from "@playwright/test";

const ECHO = "/api/proxy/api/v1/echo-headers";

const LOOPBACK = ["::1", "::ffff:127.0.0.1", "127.0.0.1"];

async function headersSeenByBackend(
  request: APIRequestContext,
  sent: Record<string, string>,
): Promise<Record<string, string>> {
  const response = await request.get(ECHO, { headers: sent });
  expect(response.status()).toBe(200);
  const { data } = (await response.json()) as {
    data: { headers: Record<string, string> };
  };
  return data.headers;
}

test("a cadeia de x-forwarded-for chega ao backend reduzida ao hop confiável", async ({
  request,
}) => {
  const headers = await headersSeenByBackend(request, {
    "x-forwarded-for": "1.2.3.4, 9.9.9.9",
  });

  expect(headers["x-forwarded-for"]).toBe("9.9.9.9");
});

test("host e protocolo forjados pelo cliente não chegam ao backend", async ({
  request,
}) => {
  const headers = await headersSeenByBackend(request, {
    "x-forwarded-host": "evil.com",
    "x-forwarded-proto": "http",
    "x-forwarded-port": "8080",
    "x-forwarded-prefix": "/evil",
    forwarded: "for=1.2.3.4;host=evil.com;proto=http",
  });

  expect.soft(headers["x-forwarded-host"]).toBeUndefined();
  expect.soft(headers["x-forwarded-proto"]).toBeUndefined();
  expect.soft(headers["x-forwarded-port"]).toBeUndefined();
  expect.soft(headers["x-forwarded-prefix"]).toBeUndefined();
  expect.soft(headers["forwarded"]).toBeUndefined();
  expect.soft(JSON.stringify(headers)).not.toContain("evil.com");
});

test("headers de IP de fornecedor forjados pelo cliente não chegam ao backend", async ({
  request,
}) => {
  const headers = await headersSeenByBackend(request, {
    "x-real-ip": "1.2.3.4",
    "cf-connecting-ip": "1.2.3.4",
    "true-client-ip": "1.2.3.4",
    "x-client-ip": "1.2.3.4",
    "x-cluster-client-ip": "1.2.3.4",
    "fastly-client-ip": "1.2.3.4",
  });

  expect.soft(headers["x-real-ip"]).toBeUndefined();
  expect.soft(headers["cf-connecting-ip"]).toBeUndefined();
  expect.soft(headers["true-client-ip"]).toBeUndefined();
  expect.soft(headers["x-client-ip"]).toBeUndefined();
  expect.soft(headers["x-cluster-client-ip"]).toBeUndefined();
  expect.soft(headers["fastly-client-ip"]).toBeUndefined();
  expect.soft(headers["x-forwarded-for"]).not.toBe("1.2.3.4");
});

test("hop que não é IP válido nunca vira o x-forwarded-for do backend", async ({
  request,
}) => {
  for (const forged of ["abc", "1.2.3.4::", "1.2.3.4, evil.com"]) {
    const headers = await headersSeenByBackend(request, {
      "x-forwarded-for": forged,
    });
    const seen = headers["x-forwarded-for"];

    expect.soft(seen, `enviado: ${forged}`).not.toBe(forged);
    expect
      .soft(
        seen === undefined || (isIP(seen) !== 0 && LOOPBACK.includes(seen)),
        `x-forwarded-for recebido para "${forged}": ${seen}`,
      )
      .toBe(true);
  }
});
