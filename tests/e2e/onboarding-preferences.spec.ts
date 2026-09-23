import { expect, test, type Page } from "@playwright/test";
import { seedOnboardingAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";

const PREFERENCES_TITLE = "Preferências";
const DONE = "Concluir cadastro";

function stepRequests(page: Page): () => Record<string, unknown>[] {
  const calls: Record<string, unknown>[] = [];
  page.on("request", (request) => {
    if (!request.url().endsWith("/api/proxy/api/v1/onboarding/preferences")) return;
    calls.push(JSON.parse(request.postData() ?? "{}"));
  });
  return () => calls;
}

function visitedPaths(page: Page): () => string[] {
  const paths: string[] = [];
  page.on("framenavigated", (frame) => {
    if (frame === page.mainFrame()) paths.push(new URL(frame.url()).pathname);
  });
  return () => paths;
}

async function pickTime(page: Page, label: string, time: string): Promise<void> {
  await page.getByLabel(label).click();
  await page.getByRole("option", { name: time, exact: true }).click();
}

test("o dono retomado nas preferências encontra o fuso pronto e os horários por escolher", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "preferences", tag: "aterrissa-preferencias" });

  await page.goto("/onboarding");

  await expect(page.getByRole("heading", { name: PREFERENCES_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("Passo 4 de 4")).toBeVisible();
  await expect.soft(page.getByLabel("Fuso horário")).toHaveText("Brasília (UTC-3)");
  await expect.soft(page.getByLabel("Abre às")).toHaveText("Selecione");
  await expect.soft(page.getByLabel("Fecha às")).toHaveText("Selecione");
  await expect.soft(page.getByLabel("A clínica trabalha com comissão")).not.toBeChecked();
  await expect.soft(page.getByRole("button", { name: DONE })).toBeEnabled();
  await expect.soft(page.getByLabel("Razão social")).toHaveCount(0);

  // A grade é de meia em meia hora: nada entre 08:00 e 08:30 para escolher.
  await page.getByLabel("Abre às").click();
  await expect(page.getByRole("option", { name: "08:30", exact: true })).toBeVisible();
  await expect.soft(page.getByRole("option", { name: "08:15", exact: true })).toHaveCount(0);
});

test("concluir o cadastro entrega o dono no painel já autenticado, sem passar pelo login", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "preferences", tag: "conclui-cadastro" });
  const sent = stepRequests(page);
  const visited = visitedPaths(page);

  await page.goto("/onboarding");
  await pickTime(page, "Abre às", "08:00");
  await pickTime(page, "Fecha às", "18:30");
  await page.getByLabel("A clínica trabalha com comissão").click();
  await page.getByRole("button", { name: DONE }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: /, Owner$/, level: 1 })).toBeVisible();
  await expect.soft(page.getByRole("complementary").getByText("Owner E2E")).toBeVisible();
  expect.soft(visited()).not.toContain("/login");
  expect.soft(sent()).toEqual([
    {
      timezone: "America/Sao_Paulo",
      opening_time: "08:00",
      closing_time: "18:30",
      uses_commission: true,
    },
  ]);

  await page.goto("/onboarding");

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect.soft(page.getByRole("heading", { name: PREFERENCES_TITLE, level: 2 })).toHaveCount(0);
});

test("horário em branco e fechamento antes da abertura barram a conclusão", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "preferences", tag: "valida-preferencias" });
  const sent = stepRequests(page);

  await page.goto("/onboarding");
  await page.getByRole("button", { name: DONE }).click();

  await expect(page.getByText("Selecione o horário de abertura")).toBeVisible();
  await expect.soft(page.getByText("Selecione o horário de fechamento")).toBeVisible();

  await pickTime(page, "Abre às", "18:00");
  await pickTime(page, "Fecha às", "09:00");
  await page.getByRole("button", { name: DONE }).click();

  await expect(page.getByText("O horário de abertura deve ser anterior ao de fechamento")).toBeVisible();

  await pickTime(page, "Fecha às", "18:00");
  await page.getByRole("button", { name: DONE }).click();

  await expect(page.getByText("O horário de abertura deve ser anterior ao de fechamento")).toBeVisible();
  await expect.soft(page.getByText("Passo 4 de 4")).toBeVisible();
  expect(sent()).toEqual([]);
});

test("recusa do servidor aparece no campo quando há um, e como aviso quando não há", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "preferences", tag: "422-preferencias" });
  let attempt = 0;
  await mockProxy(page, {
    "POST api/v1/onboarding/preferences": async (route) => {
      attempt += 1;
      const details: Record<string, string[]> =
        attempt === 1
          ? { uses_commission: ["O plano contratado não inclui comissionamento."] }
          : { opening_time: ["A clínica não pode abrir antes das 06:00."] };
      await route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify(
          apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", details),
        ),
      });
    },
  });

  await page.goto("/onboarding");
  await pickTime(page, "Abre às", "05:00");
  await pickTime(page, "Fecha às", "18:00");
  await page.getByLabel("A clínica trabalha com comissão").click();
  await page.getByRole("button", { name: DONE }).click();

  await expect(page.getByText("O plano contratado não inclui comissionamento.")).toBeVisible();
  await expect.soft(page.getByText("Passo 4 de 4")).toBeVisible();

  await page.getByRole("button", { name: DONE }).click();

  await expect(page.getByText("A clínica não pode abrir antes das 06:00.")).toBeVisible();
  await expect.soft(page.getByText("O plano contratado não inclui comissionamento.")).toHaveCount(0);
  await expect.soft(page.getByText("Os dados fornecidos são inválidos.")).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: DONE })).toBeEnabled();
});
