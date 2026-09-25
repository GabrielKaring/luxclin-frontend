import { readFile } from "node:fs/promises";
import { expect, test, type Download, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { IDS, MEDICAL_RECORD_PDF, currentDate } from "./stub/fixtures";

const RECORDS_URL = `/patients/${IDS.client}/records`;
const PROFILE_URL = `/patients/${IDS.client}`;
const EXPORT_PATH = `/api/proxy/api/v1/clients/${IDS.client}/medical-record.pdf`;
const CLIENT_PATH = `/api/proxy/api/v1/clients/${IDS.client}`;

const exportButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: /Exportar PDF|Gerando/ });

const toast = (page: Page): Locator => page.locator("[data-sonner-toast]").first();

const patientHeading = (page: Page): Locator =>
  page.getByRole("heading", { level: 1, name: "Paciente E2E" });

function trackDownloads(page: Page): Download[] {
  const files: Download[] = [];
  page.on("download", (download) => files.push(download));
  return files;
}

async function serveExport(
  page: Page,
  handler: (route: Route) => Promise<void> | void,
): Promise<void> {
  await page.route((url) => url.pathname === EXPORT_PATH, handler);
}

async function openRecords(page: Page, context: Parameters<typeof seedAuth>[0]): Promise<void> {
  await seedAuth(context, { role: "admin" });
  await page.goto(RECORDS_URL);
  await expect(patientHeading(page)).toBeVisible();
  await expect(exportButton(page)).toBeEnabled();
}

async function exportAndWait(page: Page): Promise<Download> {
  const [download] = await Promise.all([page.waitForEvent("download"), exportButton(page).click()]);
  return download;
}

test("o cabeçalho do prontuário oferece exportar em PDF e o perfil do paciente não", async ({
  page,
  context,
}) => {
  await openRecords(page, context);
  await expect(exportButton(page)).toHaveText("Exportar PDF");

  await page.goto(PROFILE_URL);

  await expect(patientHeading(page)).toBeVisible();
  await expect(exportButton(page)).toHaveCount(0);
});

test("sem os dados do paciente, o cabeçalho genérico do prontuário também exporta", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.route(
    (url) => url.pathname === CLIENT_PATH,
    (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify(apiError("SERVER_ERROR", "Erro interno.")),
      }),
  );

  await page.goto(RECORDS_URL);

  await expect(page.getByRole("heading", { name: "Prontuário do paciente" })).toBeVisible();
  await expect(exportButton(page)).toBeEnabled();
});

test("exportar baixa o PDF do paciente com o nome de arquivo dado pelo servidor", async ({
  page,
  context,
}) => {
  await openRecords(page, context);

  const download = await exportAndWait(page);

  expect(download.suggestedFilename()).toBe(`prontuario-${currentDate()}.pdf`);
  const file = await download.path();
  expect((await readFile(file)).toString("latin1")).toBe(MEDICAL_RECORD_PDF);
});

test("resposta sem Content-Disposition salva o arquivo como prontuario.pdf", async ({
  page,
  context,
}) => {
  await serveExport(page, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/pdf",
      body: Buffer.from(MEDICAL_RECORD_PDF, "latin1"),
    }),
  );
  await openRecords(page, context);

  const download = await exportAndWait(page);

  expect(download.suggestedFilename()).toBe("prontuario.pdf");
});

test("enquanto o PDF é gerado o botão fica travado e diz que está gerando", async ({
  page,
  context,
}) => {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await serveExport(page, async (route) => {
    await held;
    await route.continue();
  });
  await openRecords(page, context);

  await exportButton(page).click();

  await expect(exportButton(page)).toBeDisabled();
  await expect(exportButton(page)).toHaveText("Gerando…");

  await Promise.all([page.waitForEvent("download"), release()]);

  await expect(exportButton(page)).toBeEnabled();
  await expect(exportButton(page)).toHaveText("Exportar PDF");
});

const FAILURES = [
  {
    status: 403,
    headers: {},
    body: apiError("FORBIDDEN", "Acesso negado."),
    message: "Você não tem permissão para exportar o prontuário.",
  },
  {
    status: 404,
    headers: {},
    body: apiError("NOT_FOUND", "Recurso não encontrado."),
    message: "Paciente não encontrado ou fora dos pacientes que você atendeu.",
  },
  {
    status: 429,
    headers: { "Retry-After": "90" },
    body: apiError("TOO_MANY_REQUESTS", "Muitas tentativas."),
    message:
      "Muitas requisições em pouco tempo. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
  },
  {
    status: 500,
    headers: {},
    body: apiError("SERVER_ERROR", "Erro interno."),
    message: "Não foi possível exportar o prontuário. Tente novamente.",
  },
] as const;

for (const failure of FAILURES) {
  test(`resposta ${failure.status} avisa "${failure.message}" e não baixa arquivo`, async ({
    page,
    context,
  }) => {
    const files = trackDownloads(page);
    await serveExport(page, (route) =>
      route.fulfill({
        status: failure.status,
        contentType: "application/json",
        headers: failure.headers,
        body: JSON.stringify(failure.body),
      }),
    );
    await openRecords(page, context);

    await exportButton(page).click();

    await expect(toast(page)).toContainText(failure.message);
    expect(files).toEqual([]);
    await expect(exportButton(page)).toBeEnabled();
  });
}
