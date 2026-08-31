import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";

const STUB_DAY_NOON = new Date("2026-08-03T12:00:00Z");

const AGENDA_PATH = "/api/proxy/api/v1/appointments";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";

function trackReads(page: Page): () => Record<string, number> {
  const counts: Record<string, number> = { [AGENDA_PATH]: 0, [SUMMARY_PATH]: 0 };

  page.on("request", (request) => {
    if (request.method() !== "GET") return;
    const { pathname, searchParams } = new URL(request.url());
    if (pathname === AGENDA_PATH && searchParams.has("to")) return;
    if (pathname in counts) counts[pathname] += 1;
  });

  return () => ({ ...counts });
}

const agendaBlock = (page: Page) => page.getByRole("button", { name: /09:00.*Paciente E2E/ });

async function openAgenda(page: Page) {
  await page.getByRole("link", { name: "Agenda" }).click();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  await expect(agendaBlock(page)).toBeVisible();
  await page.waitForLoadState("networkidle");
}

async function openFinancial(page: Page) {
  await page.getByRole("link", { name: "Comissões" }).click();
  await expect(page.getByRole("heading", { name: "Resumo da clínica", exact: true })).toBeVisible();
  await expect(page.getByText("Faturamento bruto", { exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

test("voltar para a agenda e para o financeiro sem recarregar reaproveita a leitura recente", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(STUB_DAY_NOON);
  const reads = trackReads(page);

  await page.goto("/appointments");
  await expect(agendaBlock(page)).toBeVisible();
  await expect.poll(() => reads()[AGENDA_PATH]).toBe(1);
  await page.waitForLoadState("networkidle");

  await openFinancial(page);
  await expect.poll(() => reads()[SUMMARY_PATH]).toBe(1);

  await openAgenda(page);
  expect.soft(reads()[AGENDA_PATH]).toBe(1);

  await openFinancial(page);
  expect(reads()[SUMMARY_PATH]).toBe(1);
});
