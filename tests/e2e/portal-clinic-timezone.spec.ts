import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type { ProbeReport } from "../unit/clinic-timezone-probe";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import { seedAuth } from "./fixtures/auth";
import { CLINIC_TIMEZONE } from "./stub/fixtures";

const PORTAL_URL = "/portal";

const CLIENT_NAME = "Cliente E2E";
const PORTAL_GREETING = "Olá!";
const UNCONFIRMED_ACCESS_TITLE = "Não conseguimos confirmar seu acesso";

const DEVICE_TIMEZONE = "America/Sao_Paulo";

const INSTANT = "2026-08-25T02:30:00Z";

const PROBE = join(__dirname, "..", "unit", "clinic-timezone-probe.ts");
const PROBE_TSCONFIG = join(__dirname, "..", "unit", "tsconfig.json");

let cached: ProbeReport | null = null;

function probeReport(): ProbeReport {
  if (cached) return cached;

  const stdout = execFileSync(process.execPath, ["--import", "tsx", PROBE, INSTANT], {
    cwd: join(__dirname, "..", ".."),
    encoding: "utf-8",
    env: { ...process.env, TSX_TSCONFIG_PATH: PROBE_TSCONFIG, TZ: DEVICE_TIMEZONE },
  });
  const lines = stdout.trim().split("\n");

  cached = JSON.parse(lines[lines.length - 1]) as ProbeReport;

  return cached;
}

const greeting = (page: Page) => page.getByRole("heading", { name: PORTAL_GREETING });

// ---------------------------------------------------------------------------
// Contrato do contexto do fuso
// ---------------------------------------------------------------------------

test.describe("fuso da clínica no contexto do portal", () => {
  test("o fuso da clínica chega intacto a quem consome o contexto", () => {
    const { withTimezone } = probeReport();

    expect(withTimezone.read, "o consumidor não chegou a ser renderizado").toBe(true);
    expect(withTimezone.value).toBe("America/Manaus");
  });

  test("clínica sem fuso entrega undefined ao consumidor, nunca null", () => {
    const { withoutTimezone } = probeReport();

    expect(withoutTimezone.read, "o consumidor não chegou a ser renderizado").toBe(true);
    // A distinção importa: para o Intl, `null` não é ausência de fuso, é fuso
    // inválido — e um `RangeError` derruba a tela em vez de degradar.
    expect(withoutTimezone.isNull, "null vazando para o consumidor").toBe(false);
    expect(withoutTimezone.type).toBe("undefined");
  });

  test("consumidor fora do provider fica sem fuso em vez de quebrar", () => {
    const { withoutProvider } = probeReport();

    expect(withoutProvider.read, "o consumidor não chegou a ser renderizado").toBe(true);
    expect(withoutProvider.type).toBe("undefined");
  });

  test("o fuso da clínica manda na data exibida, não o fuso do dispositivo", () => {
    const { withTimezone } = probeReport();

    // 02:30 UTC ainda é véspera em Manaus (UTC-4), e já são 23:30 em São Paulo.
    expect(withTimezone.failure, "o fuso da clínica foi recusado").toBeNull();
    expect(withTimezone.formatted).toBe("24/08/2026, 22:30");
  });

  test("sem fuso a data sai no dispositivo, em vez de falhar a formatação", () => {
    const { withoutTimezone } = probeReport();

    expect(withoutTimezone.failure, "o valor entregue não serviu ao Intl").toBeNull();
    expect(withoutTimezone.formatted).toBe("24/08/2026, 23:30");
  });
});

// ---------------------------------------------------------------------------
// Perfil da sessão
// ---------------------------------------------------------------------------

test.describe("fuso da clínica no perfil da sessão", () => {
  test("o perfil carrega o fuso da clínica como campo obrigatório", () => {
    const base: Omit<CurrentUser, "clinicTimezone"> = {
      name: CLIENT_NAME,
      email: "cliente@luxclin.dev",
      roles: ["client"],
      usesCommission: true,
      onboardingCompleted: true,
      onboardingStep: "completed",
      clinicDocument: null,
    };

    const user: CurrentUser = { ...base, clinicTimezone: null };

    expect(user.clinicTimezone).toBeNull();
    // Campo opcional deixaria cada consumidor decidir o que fazer com o buraco.
    // @ts-expect-error clinicTimezone é obrigatório em CurrentUser
    const incompleto: CurrentUser = { ...base };
    expect(incompleto.name).toBe(CLIENT_NAME);
  });
});

// ---------------------------------------------------------------------------
// Moldura do portal
// ---------------------------------------------------------------------------

test.describe("portal do cliente com o fuso da clínica", () => {
  test("o fuso vindo do perfil atravessa a moldura até o cliente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client" });
    await page.goto(PORTAL_URL);

    await expect(greeting(page)).toBeVisible();
    // O provider é componente de cliente: suas props viajam no payload da
    // navegação. Sem o fuso ali, nada no cliente teria como usá-lo.
    expect(await page.content()).toContain(CLINIC_TIMEZONE);
  });

  test("perfil sem a clínica no payload não tira o portal do ar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client", fault: "me-without-clinic" });
    await page.goto(PORTAL_URL);

    await expect(greeting(page)).toBeVisible();
    // O resto do perfil segue mapeado: a falta do fuso não leva o nome junto.
    await expect.soft(page.getByText(CLIENT_NAME)).toBeVisible();
    expect
      .soft(await page.content(), "fuso inventado sem a clínica no payload")
      .not.toContain(CLINIC_TIMEZONE);
  });

  test("clínica no payload sem o campo de fuso não tira o portal do ar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client", fault: "clinic-without-commission" });
    await page.goto(PORTAL_URL);

    await expect(greeting(page)).toBeVisible();
    await expect.soft(page.getByText(CLIENT_NAME)).toBeVisible();
  });

  test("perfil recusado segue mostrando o aviso, sem o conteúdo do portal", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client", fault: "me-forbidden" });
    await page.goto(PORTAL_URL);

    await expect(
      page.getByRole("heading", { name: UNCONFIRMED_ACCESS_TITLE, exact: true }),
    ).toBeVisible();
    await expect.soft(greeting(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/portal$/);
    // A saída continua ao alcance de quem não passou da moldura.
    await expect.soft(page.getByRole("button", { name: "Sair" })).toBeVisible();
  });
});
