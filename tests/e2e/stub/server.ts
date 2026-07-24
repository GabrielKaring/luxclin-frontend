import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import {
  APPOINTMENTS,
  AVAILABILITY,
  CLIENTS,
  IDS,
  LOGIN_CREDENTIALS,
  PROCEDURES,
  PROFESSIONALS,
  ROOMS,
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

// Resposta sem envelope {data} — alguns endpoints (ex.: /professionals) devolvem array cru.
function raw(res: ServerResponse, body: unknown, status = 200): void {
  send(res, status, body);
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

  // --- Agendamento (grade + drawer de criação) ---
  "GET /api/v1/appointments": (_ctx, res) => ok(res, APPOINTMENTS),
  "GET /api/v1/appointments/availability": (_ctx, res) => ok(res, AVAILABILITY),
  "POST /api/v1/appointments": ({ body }, res) => {
    const b = (body ?? {}) as { starts_at?: string; notes?: string | null };
    // ends_at nulo (duração 0 no normalize) evita ends_at < starts_at quando o
    // teste cria em outro horário.
    return ok(
      res,
      { ...APPOINTMENTS[0], starts_at: b.starts_at ?? APPOINTMENTS[0].starts_at, ends_at: null, notes: b.notes ?? null },
      201,
    );
  },

  // --- Lookups do drawer ---
  "GET /api/v1/clients": (_ctx, res) => ok(res, CLIENTS),
  "GET /api/v1/procedures": (_ctx, res) => ok(res, PROCEDURES),
  "GET /api/v1/rooms": (_ctx, res) => ok(res, ROOMS),
  "GET /api/v1/professionals": (_ctx, res) => raw(res, PROFESSIONALS),
};

// Rotas dinâmicas (path param). As respostas são estáticas, então o handler
// ignora o id capturado. Testadas por ordem, após as rotas exatas.
const dynamicRoutes: { method: string; pattern: RegExp; handler: Handler }[] = [
  {
    method: "GET",
    pattern: /^\/api\/v1\/procedures\/[^/]+\/professionals$/,
    handler: (_ctx, res) => ok(res, PROFESSIONALS),
  },
  {
    method: "GET",
    pattern: /^\/api\/v1\/procedures\/[^/]+\/rooms$/,
    handler: (_ctx, res) => ok(res, ROOMS),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/appointments\/[^/]+\/cancel$/,
    handler: (_ctx, res) => ok(res, { id: IDS.appointment, status: "cancelled" }),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/v1\/appointments\/[^/]+\/check-in$/,
    handler: (_ctx, res) => ok(res, { id: IDS.appointment, status: "in_progress" }),
  },
];

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      if (chunks.length === 0) return resolve(undefined);
      const rawText = Buffer.concat(chunks).toString("utf8");
      try {
        resolve(JSON.parse(rawText));
      } catch {
        resolve(rawText);
      }
    });
  });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const method = (req.method ?? "GET").toUpperCase();
  const pathname = url.pathname.replace(/\/$/, "") || "/";
  const key = `${method} ${pathname}`;

  const handler =
    routes[key] ??
    dynamicRoutes.find((r) => r.method === method && r.pattern.test(pathname))?.handler;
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
