import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import {
  LOGIN_CREDENTIALS,
  SEED_PASSWORD,
  USERS,
  accessTokenFor,
  refreshTokenFor,
  roleFromAuthHeader,
  roleFromRefreshToken,
  type Role,
} from "./fixtures";


const PORT = Number(process.env.STUB_PORT ?? 8788);

type Ctx = {
  role: Role | null;
  body: unknown;
  search: URLSearchParams;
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

function fail(
  res: ServerResponse,
  status: number,
  code: string,
  message: string,
  details: Record<string, string[] | string> = {},
): void {
  send(res, status, { error: true, code, message, details });
}


const routes: Record<string, Handler> = {
  "GET /health": (_ctx, res) => send(res, 200, { status: "ok" }),

  "POST /api/v1/auth/login": ({ body }, res) => {
    const { email, password } = (body ?? {}) as { email?: string; password?: string };
    const role = email ? LOGIN_CREDENTIALS[email] : undefined;
    if (!role || password !== SEED_PASSWORD) {
      return fail(res, 401, "UNAUTHENTICATED", "E-mail ou senha incorretos.");
    }
    return ok(res, {
      access_token: accessTokenFor(role),
      refresh_token: refreshTokenFor(role),
    });
  },

  "POST /api/v1/auth/register": (_ctx, res) => ok(res, { registered: true }, 201),

  "POST /api/v1/auth/refresh": ({ body }, res) => {
    const { refresh_token } = (body ?? {}) as { refresh_token?: string };
    const role = roleFromRefreshToken(refresh_token);
    if (!role) return fail(res, 401, "UNAUTHENTICATED", "Sessão expirada.");
    return ok(res, {
      access_token: accessTokenFor(role),
      refresh_token: refreshTokenFor(role),
    });
  },

  "POST /api/v1/auth/logout": (_ctx, res) => send(res, 204),

  "GET /api/v1/me": ({ role }, res) => {
    if (!role) return fail(res, 401, "UNAUTHENTICATED", "Não autenticado.");
    return ok(res, USERS[role]);
  },
};

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      if (chunks.length === 0) return resolve(undefined);
      const raw = Buffer.concat(chunks).toString("utf8");
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(raw);
      }
    });
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const method = (req.method ?? "GET").toUpperCase();
  const key = `${method} ${url.pathname.replace(/\/$/, "") || "/"}`;

  const handler = routes[key];
  if (!handler) {
    return fail(res, 404, "NOT_FOUND", `Rota não mapeada no stub: ${key}`);
  }

  const ctx: Ctx = {
    role: roleFromAuthHeader(req.headers["authorization"]),
    body: method === "GET" || method === "HEAD" ? undefined : await readBody(req),
    search: url.searchParams,
  };
  handler(ctx, res);
});

server.listen(PORT, () => {
  console.log(`[e2e-stub] ouvindo em http://localhost:${PORT}`);
});
