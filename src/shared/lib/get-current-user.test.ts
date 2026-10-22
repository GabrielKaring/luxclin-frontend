/** @jest-environment node */

jest.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));

const ORIGINAL_API_URL = process.env.API_URL;

function backendMe(data: Record<string, unknown>) {
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL) => {
    if (String(input) !== "http://api.test/api/v1/me") return new Response(null, { status: 404 });
    return new Response(JSON.stringify({ data }), { status: 200 });
  }) as typeof fetch;
}

async function currentUser() {
  const { getCurrentUserResult } = await import("./get-current-user");
  const result = await getCurrentUserResult();
  if (result.status !== "ok") throw new Error(`status inesperado: ${result.status}`);
  return result.user;
}

beforeEach(() => {
  process.env.API_URL = "http://api.test";
  jest.resetModules();
});

afterAll(() => {
  if (ORIGINAL_API_URL === undefined) delete process.env.API_URL;
  else process.env.API_URL = ORIGINAL_API_URL;
});

describe("getCurrentUserResult", () => {
  it.each([
    { when: "o /me traz a data", data: { setup_tour_completed_at: "2026-10-08T14:03:12.000000Z" }, expected: "2026-10-08T14:03:12.000000Z" },
    { when: "o /me não traz o campo", data: {}, expected: null },
  ])("expõe a conclusão do tour como $expected quando $when", async ({ data, expected }) => {
    backendMe({ name: "Ana", ...data });

    expect((await currentUser()).setupTourCompletedAt).toBe(expected);
  });

  it("expõe o id do /me como id do usuário corrente", async () => {
    backendMe({ id: "9f1c2a4e-0000-4000-8000-000000000001", name: "Ana" });

    expect((await currentUser()).id).toBe("9f1c2a4e-0000-4000-8000-000000000001");
  });
});

describe("getCurrentUserResult — assinatura da clínica", () => {
  it("mapeia access, plan e billing do /me para o usuário corrente", async () => {
    backendMe({
      name: "Ana",
      clinic: {
        access: {
          status: "past_due",
          trial_ends_at: "2026-10-24T04:41:03.000000Z",
          deletion_at: "2027-01-07T04:41:04.000000Z",
          current_period_end: "2026-11-01T00:00:00.000000Z",
          grace_ends_at: "2026-11-08T00:00:00.000000Z",
          blocked_at: "2026-11-15T00:00:00.000000Z",
        },
        plan: {
          code: "profissional",
          interval: "annual",
          source: "gateway",
          modules: ["financial", "client_portal"],
          founder: true,
          scheduled_change: { plan: "essencial", interval: "monthly", effective_at: "2026-11-10T04:41:05.000000Z" },
          recommended: "essencial",
        },
        billing: { can_manage: true, contact_name: "Maria Souza" },
      },
    });

    const user = await currentUser();

    expect(user.access).toEqual({
      status: "past_due",
      trialEndsAt: "2026-10-24T04:41:03.000000Z",
      deletionAt: "2027-01-07T04:41:04.000000Z",
      currentPeriodEnd: "2026-11-01T00:00:00.000000Z",
      graceEndsAt: "2026-11-08T00:00:00.000000Z",
      blockedAt: "2026-11-15T00:00:00.000000Z",
    });
    expect(user.plan).toEqual({
      code: "profissional",
      interval: "annual",
      source: "gateway",
      modules: ["financial", "client_portal"],
      founder: true,
      scheduledChange: { plan: "essencial", interval: "monthly", effectiveAt: "2026-11-10T04:41:05.000000Z" },
      recommended: "essencial",
    });
    expect(user.billing).toEqual({ canManage: true, contactName: "Maria Souza" });
  });

  it.each([
    { when: "o backend ainda não manda os blocos", clinic: { timezone: "America/Sao_Paulo" } },
    { when: "os blocos vêm nulos", clinic: { access: null, plan: null, billing: null } },
    { when: "a clínica vem nula", clinic: null },
  ])("deixa access, plan e billing nulos quando $when", async ({ clinic }) => {
    backendMe({ name: "Ana", clinic });

    const user = await currentUser();

    expect(user.access).toBeNull();
    expect(user.plan).toBeNull();
    expect(user.billing).toBeNull();
  });

  it("descarta o que está fora do contrato e só reconhece can_manage e founder com true explícito", async () => {
    backendMe({
      name: "Ana",
      clinic: {
        access: { status: "paused" },
        plan: {
          code: "gold",
          interval: "weekly",
          source: "promo",
          modules: ["financial", "crm", 7],
          founder: "true",
          recommended: "diamante",
        },
        billing: { can_manage: "true", contact_name: "   " },
      },
    });

    const user = await currentUser();

    expect(user.access?.status).toBeNull();
    expect(user.plan).toMatchObject({
      code: null,
      interval: null,
      source: null,
      modules: ["financial"],
      founder: false,
      recommended: null,
    });
    expect(user.billing).toEqual({ canManage: false, contactName: null });
  });

  it("assume nenhum módulo e nenhuma gestão quando o bloco vem sem esses campos", async () => {
    backendMe({
      name: "Ana",
      clinic: { plan: { code: "essencial" }, billing: { contact_name: "Dona Sem" } },
    });

    const user = await currentUser();

    expect(user.plan?.modules).toEqual([]);
    expect(user.billing).toEqual({ canManage: false, contactName: "Dona Sem" });
  });
});
