import { CASES, type ContractCase } from "./cases";
import {
  provisionApiFixtures,
  SEEDED_PROFESSIONAL,
  STUB_FIXTURES,
  type Credential,
  type FixtureName,
  type Fixtures,
} from "./fixtures";
import { accessTokenFor } from "../e2e/stub/fixtures";
import type { Role } from "../e2e/stub/fixtures";

const STUB = process.env.STUB_URL ?? "http://localhost:8788";
const API = process.env.API_URL ?? "http://localhost:8000";

const CREDENTIALS: Partial<Record<Role, Credential>> = {
  owner: { email: "owner@luxclin.app.br", password: "password" },
  admin: { email: "admin@luxclin.app.br", password: "password" },
  professional: SEEDED_PROFESSIONAL,
};

type Side = "stub" | "api";

type Observed = {
  readonly status: number;
  readonly code: string | null;
  readonly detailKeys: readonly string[];
  readonly envelope: "data" | "error" | "outro";
  readonly contentType: string;
  readonly attachment: string;
  readonly dataKeys: readonly string[];
  readonly itemKeys: readonly string[];
  readonly envelopeKeys: readonly string[];
  readonly metaKeys: readonly string[];
  readonly bom: boolean;
};

type Divergence = {
  readonly field: string;
  readonly stub: unknown;
  readonly api: unknown;
};

async function tokenForApi(
  role: Role,
  credentials: Partial<Record<Role, Credential>>,
): Promise<string> {
  const credential = credentials[role];
  if (!credential) {
    throw new Error(
      `Não há conta para o papel "${role}": o TestUsersSeeder semeia owner, admin e professional, e o setup registra o client pelo portal.`,
    );
  }

  let response: Response;
  try {
    response = await fetch(`${API}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(credential),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    throw new Error(
      `A API em ${API} não respondeu ao login: ${error instanceof Error ? error.message : error}`,
    );
  }

  if (!response.ok) {
    throw new Error(`Login de ${role} na API real falhou com ${response.status}.`);
  }

  const payload = (await response.json()) as { data?: { access_token?: string } };
  const token = payload.data?.access_token;
  if (!token) throw new Error(`Login de ${role} não devolveu access_token.`);
  return token;
}

function authHeader(side: Side, role: Role, apiToken: string): string {
  return side === "stub" ? `Bearer ${accessTokenFor(role)}` : `Bearer ${apiToken}`;
}

function resolve(text: string, fixtures: Fixtures): string {
  return text.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const id = fixtures[name as FixtureName];
    if (!id) throw new Error(`O caso cita a fixture "${name}", que não existe.`);
    return id;
  });
}

async function observe(
  side: Side,
  base: string,
  testCase: ContractCase,
  apiToken: string,
  fixtures: Fixtures,
): Promise<Observed> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const form = testCase.form?.();

  if (testCase.rawBody) {
    headers["Content-Type"] = testCase.rawBody.contentType;
  } else if (!form && testCase.body !== undefined && !testCase.omitContentType) {
    headers["Content-Type"] = "application/json";
  }

  if (testCase.role) {
    headers.Authorization = authHeader(side, testCase.role, apiToken);
  }

  const path = resolve(testCase.path, fixtures);

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method: testCase.method,
      headers,
      signal: AbortSignal.timeout(15_000),
      body:
        form ??
        (testCase.rawBody
          ? testCase.rawBody.payload
          : testCase.body === undefined
            ? undefined
            : resolve(JSON.stringify(testCase.body), fixtures)),
    });
  } catch (error) {
    const alvo = side === "stub" ? "o stub" : "a API";
    throw new Error(
      `${alvo} não respondeu ${testCase.method} ${path}: ${error instanceof Error ? error.message : error}`,
    );
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  const raw = new TextDecoder().decode(bytes);
  let parsed: unknown = null;
  try {
    parsed = raw.length > 0 ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }

  const record = (parsed ?? {}) as Record<string, unknown>;
  const details = (record.details ?? {}) as Record<string, unknown>;

  return {
    status: response.status,
    code: typeof record.code === "string" ? record.code : null,
    detailKeys: Object.keys(details).sort(),
    envelope: "data" in record ? "data" : "error" in record ? "error" : "outro",
    contentType: (response.headers.get("content-type") ?? "").split(";")[0].trim(),
    attachment: attachmentShape(response.headers.get("content-disposition"), fixtures),
    dataKeys: topLevelKeys(record.data),
    itemKeys: Array.isArray(record.data) ? topLevelKeys(record.data[0]) : [],
    envelopeKeys: Object.keys(record).sort(),
    metaKeys: topLevelKeys(record.meta),
    bom: bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf,
  };
}

function topLevelKeys(data: unknown): readonly string[] {
  if (Array.isArray(data)) return ["(lista)"];
  if (data === null || typeof data !== "object") return [];
  return Object.keys(data as Record<string, unknown>).sort();
}

function routeFamily(path: string): string {
  return path
    .split("?")[0]
    .split("/")
    .map((part) => (/^[0-9a-f-]{36}$/i.test(part) || part.startsWith("{") ? ":id" : part))
    .join("/");
}

function comparableBody(observed: Observed, testCase: ContractCase): boolean {
  if (testCase.compareFirstItem) return observed.itemKeys.length > 0;
  return observed.dataKeys.length > 0 && observed.dataKeys[0] !== "(lista)";
}

async function stubInventory(): Promise<readonly string[]> {
  try {
    const response = await fetch(`${STUB}/__e2e/routes`, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return [];
    return ((await response.json()) as { routes?: string[] }).routes ?? [];
  } catch {
    return [];
  }
}

function reportCoverage(observed: Map<ContractCase, Observed>, inventory: readonly string[]): void {
  const byRoute = new Map<string, { statuses: Set<number>; corpoComparado: boolean }>();
  for (const testCase of CASES) {
    const key = `${testCase.method} ${routeFamily(testCase.path)}`;
    const entry = byRoute.get(key) ?? { statuses: new Set<number>(), corpoComparado: false };
    entry.statuses.add(testCase.expectedStatus);

    const api = observed.get(testCase);
    if (testCase.expectedStatus < 300 && api && comparableBody(api, testCase)) entry.corpoComparado = true;
    byRoute.set(key, entry);
  }

  const semSucesso: string[] = [];
  const semCorpo: string[] = [];
  for (const [route, entry] of byRoute) {
    const temSucesso = [...entry.statuses].some((status) => status < 300);
    if (!temSucesso) semSucesso.push(route);
    else if (!entry.corpoComparado) semCorpo.push(route);
  }

  const semCaso = inventory.filter((route) => !byRoute.has(route));

  console.log(
    `\nCobertura: ${byRoute.size} de ${inventory.length || "?"} rotas do stub, ${CASES.length} casos.`,
  );
  for (const [route, entry] of [...byRoute.entries()].sort()) {
    const marca = entry.corpoComparado ? "corpo comparado" : "corpo não comparado";
    console.log(`  ${[...entry.statuses].sort().join(" ")}  ${route}  (${marca})`);
  }
  if (semSucesso.length > 0) {
    console.log(`\n${semSucesso.length} rotas sem nenhum caso de sucesso:`);
    for (const route of semSucesso.sort()) console.log(`  ${route}`);
  }
  if (semCaso.length > 0) {
    console.log(`\n${semCaso.length} rotas que o stub serve e o contrato não exercita:`);
    for (const route of [...semCaso].sort()) console.log(`  ${route}`);
  }
  if (semCorpo.length > 0) {
    console.log(
      `\n${semCorpo.length} rotas com caso de sucesso cujo corpo não é comparado (lista, corpo vazio ou não-JSON):`,
    );
    for (const route of semCorpo.sort()) console.log(`  ${route}`);
  }
}

function attachmentShape(header: string | null, fixtures: Fixtures): string {
  if (!header) return "(nenhum)";
  return header
    .replaceAll(`-${fixtures.loggedProfessionalSlug}-`, "-{profissional}-")
    .replace(/\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/g, "{data}")
    .replace(/\d{4}-(0[1-9]|1[0-2])/g, "{periodo}");
}

function compare(stub: Observed, api: Observed, testCase: ContractCase): Divergence[] {
  const found: Divergence[] = [];

  if (api.status !== testCase.expectedStatus) {
    found.push({
      field: `a API fugiu do status declarado (${testCase.expectedStatus})`,
      stub: stub.status,
      api: api.status,
    });
  }
  if (testCase.expectedCode && api.code !== testCase.expectedCode) {
    found.push({
      field: `a API fugiu do code declarado (${testCase.expectedCode})`,
      stub: stub.code,
      api: api.code,
    });
  }

  if (stub.status !== api.status) {
    found.push({ field: "status HTTP", stub: stub.status, api: api.status });
  }
  if (stub.envelope !== api.envelope) {
    found.push({ field: "envelope da resposta", stub: stub.envelope, api: api.envelope });
  }
  if (stub.code !== api.code) {
    found.push({ field: "code do erro", stub: stub.code, api: api.code });
  }
  if (stub.detailKeys.join(",") !== api.detailKeys.join(",")) {
    found.push({
      field: "campos em details",
      stub: stub.detailKeys.join(", ") || "(nenhum)",
      api: api.detailKeys.join(", ") || "(nenhum)",
    });
  }
  if (stub.contentType !== api.contentType) {
    found.push({ field: "tipo do conteúdo", stub: stub.contentType, api: api.contentType });
  }
  if (stub.attachment !== api.attachment) {
    found.push({ field: "anexo da resposta", stub: stub.attachment, api: api.attachment });
  }
  if (stub.dataKeys.join(",") !== api.dataKeys.join(",")) {
    found.push({
      field: "campos em data",
      stub: stub.dataKeys.join(", ") || "(nenhum)",
      api: api.dataKeys.join(", ") || "(nenhum)",
    });
  }
  if (
    testCase.compareFirstItem &&
    (api.itemKeys.length === 0 || stub.itemKeys.join(",") !== api.itemKeys.join(","))
  ) {
    found.push({
      field: "campos do primeiro item da lista",
      stub: stub.itemKeys.join(", ") || "(lista vazia)",
      api: api.itemKeys.join(", ") || "(lista vazia)",
    });
  }
  if (stub.envelopeKeys.join(",") !== api.envelopeKeys.join(",")) {
    found.push({
      field: "campos no envelope",
      stub: stub.envelopeKeys.join(", ") || "(nenhum)",
      api: api.envelopeKeys.join(", ") || "(nenhum)",
    });
  }
  if (stub.bom !== api.bom) {
    found.push({
      field: "BOM UTF-8 nos primeiros bytes",
      stub: stub.bom ? "presente" : "ausente",
      api: api.bom ? "presente" : "ausente",
    });
  }
  if (stub.metaKeys.join(",") !== api.metaKeys.join(",")) {
    found.push({
      field: "campos em meta",
      stub: stub.metaKeys.join(", ") || "(nenhum)",
      api: api.metaKeys.join(", ") || "(nenhum)",
    });
  }
  return found;
}

async function main(): Promise<void> {
  const adminToken = await tokenForApi("admin", CREDENTIALS);
  const provisioned = await provisionApiFixtures(API, adminToken);
  const credentials = { ...CREDENTIALS, client: provisioned.client };
  const apiFixtures = provisioned.fixtures;

  const tokens = new Map<Role, string>([["admin", adminToken]]);
  for (const role of new Set(CASES.map((one) => one.role).filter((role): role is Role => !!role))) {
    if (!tokens.has(role)) tokens.set(role, await tokenForApi(role, credentials));
  }

  const failures: { testCase: ContractCase; divergences: Divergence[] }[] = [];
  const observations = new Map<ContractCase, Observed>();

  for (const testCase of CASES) {
    const apiToken = testCase.role ? (tokens.get(testCase.role) ?? "") : "";
    const [stub, api] = await Promise.all([
      observe("stub", STUB, testCase, apiToken, STUB_FIXTURES),
      observe("api", API, testCase, apiToken, apiFixtures),
    ]);

    observations.set(testCase, api);
    const divergences = compare(stub, api, testCase);
    if (divergences.length > 0) {
      failures.push({ testCase, divergences });
      console.log(`DIVERGE  ${testCase.method} ${testCase.path}  ${testCase.name}`);
    } else {
      console.log(`ok       ${testCase.method} ${testCase.path}  ${testCase.name}`);
    }
  }

  reportCoverage(observations, await stubInventory());

  if (failures.length === 0) {
    console.log(`\n${CASES.length} casos conferidos: o stub responde como a API.`);
    return;
  }

  console.log(`\n${failures.length} de ${CASES.length} casos divergem:\n`);
  for (const { testCase, divergences } of failures) {
    console.log(`${testCase.method} ${testCase.path}  (${testCase.name})`);
    for (const one of divergences) {
      console.log(`    ${one.field}: stub devolveu ${one.stub}, a API devolveu ${one.api}`);
    }
    console.log("");
  }
  console.log("Divergência se corrige no stub, aproximando-o da API, nunca o contrário.");
  process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
