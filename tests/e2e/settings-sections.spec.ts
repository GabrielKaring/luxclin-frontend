import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { AUTH_SESSIONS, CLINIC_SETTINGS } from "./stub/fixtures";

const SETTINGS_PATH = "/api/proxy/api/v1/clinic/settings";

const SESSIONS_PATH = "/api/proxy/api/v1/auth/sessions";

const [CURRENT_SESSION, OTHER_SESSION] = AUTH_SESSIONS;

function trackSettingsPuts(page: Page): unknown[] {
  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() !== "PUT") return;
    if (new URL(request.url()).pathname !== SETTINGS_PATH) return;
    sent.push(request.postDataJSON());
  });

  return sent;
}

function trackSessionDeletes(page: Page): string[] {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "DELETE") return;
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(SESSIONS_PATH)) calls.push(pathname);
  });

  return calls;
}

test.describe("configurações — dados da clínica", () => {
  test("o 422 do endereço aparece no campo, e salvar de novo envia os dados cadastrais com vazio como nulo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const sent = trackSettingsPuts(page);
    let refused = false;
    await page.route(
      (url) => url.pathname === SETTINGS_PATH,
      async (route) => {
        if (route.request().method() !== "PUT" || refused) return route.fallback();
        refused = true;
        await route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify(
            apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
              "address.state": ["O campo UF deve ter 2 caracteres."],
            }),
          ),
        });
      },
    );
    await page.goto("/settings");

    await expect(page.getByLabel("Nome fantasia *")).toHaveValue("Clínica E2E");
    await expect.soft(page.getByLabel("Complemento")).toHaveValue("Sala 2");

    await page.getByLabel("Nome fantasia *").fill("Clínica Nova");
    await page.getByLabel("Razão social").fill("");
    await page.getByLabel("UF").fill("pr");
    await page.getByRole("button", { name: "Salvar alterações", exact: true }).click();

    await expect(page.getByText("O campo UF deve ter 2 caracteres.")).toBeVisible();
    await expect.soft(page.getByLabel("UF")).toHaveAttribute("aria-invalid", "true");

    await page.getByRole("button", { name: "Salvar alterações", exact: true }).click();

    await expect(page.getByText("Dados da clínica salvos.")).toBeVisible();
    const expected = {
      timezone: CLINIC_SETTINGS.timezone,
      business_hours: CLINIC_SETTINGS.business_hours,
      name: "Clínica Nova",
      legal_name: null,
      document: CLINIC_SETTINGS.document,
      email: CLINIC_SETTINGS.email,
      phone: CLINIC_SETTINGS.phone,
      address: { ...CLINIC_SETTINGS.address, state: "PR" },
    };
    expect(sent).toEqual([expected, expected]);
  });
});

test.describe("configurações — notificações", () => {
  test("ligar a revisão da agenda salva as três preferências junto com a grade atual", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const sent = trackSettingsPuts(page);
    await page.goto("/settings?section=notifications");

    const reminder = page.getByRole("switch", { name: "Lembrete de agendamento", exact: true });
    const review = page.getByRole("switch", { name: "Revisão da agenda", exact: true });
    await expect(reminder).toHaveAttribute("aria-checked", "true");
    await expect.soft(review).toHaveAttribute("aria-checked", "false");

    await review.click();

    await expect(page.getByText("Preferência de notificação salva.")).toBeVisible();
    await expect.soft(review).toHaveAttribute("aria-checked", "true");
    expect(sent).toEqual([
      {
        timezone: CLINIC_SETTINGS.timezone,
        business_hours: CLINIC_SETTINGS.business_hours,
        notifications: {
          appointment_reminder: true,
          appointment_confirmation: true,
          schedule_review: true,
        },
      },
    ]);
  });
});

test.describe("configurações — sessões ativas", () => {
  test("encerrar outra sessão mantém a tela, e encerrar a atual leva ao login com a sessão apagada", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const deletes = trackSessionDeletes(page);
    await page.goto("/settings?section=security");

    const current = page.getByRole("listitem").filter({ hasText: CURRENT_SESSION.name });
    const other = page.getByRole("listitem").filter({ hasText: OTHER_SESSION.name });
    await expect(current).toContainText("Sessão atual");
    await expect.soft(other).not.toContainText("Sessão atual");

    await other.getByRole("button", { name: "Encerrar", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Encerrar sessão" })).toBeVisible();
    await dialog.getByRole("button", { name: "Encerrar sessão", exact: true }).click();

    await expect(page.getByText("Sessão encerrada.")).toBeVisible();
    await expect.soft(page).toHaveURL(/\/settings\?section=security$/);
    expect.soft(deletes).toEqual([`${SESSIONS_PATH}/${OTHER_SESSION.id}`]);

    await current.getByRole("button", { name: "Encerrar", exact: true }).click();
    await expect(dialog.getByRole("heading", { name: "Encerrar esta sessão" })).toBeVisible();
    await dialog.getByRole("button", { name: "Encerrar e sair", exact: true }).click();

    await expect(page).toHaveURL(/\/login$/);
    expect(deletes).toEqual([
      `${SESSIONS_PATH}/${OTHER_SESSION.id}`,
      `${SESSIONS_PATH}/${CURRENT_SESSION.id}`,
    ]);
    const names = (await context.cookies()).map((cookie) => cookie.name);
    expect.soft(names).not.toContain("access_token");
    expect(names).not.toContain("refresh_token");
  });

  test("encerrar todas chama a rota sem id e leva ao login", async ({ page, context }) => {
    await seedAuth(context, { role: "receptionist" });
    const deletes = trackSessionDeletes(page);
    await page.goto("/settings");

    await page.getByRole("button", { name: "Encerrar todas", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Encerrar todas as sessões" })).toBeVisible();
    await dialog.getByRole("button", { name: "Encerrar todas", exact: true }).click();

    await expect(page).toHaveURL(/\/login$/);
    expect(deletes).toEqual([SESSIONS_PATH]);
  });
});
