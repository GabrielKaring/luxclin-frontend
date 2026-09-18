import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { PROFESSIONAL_IN_REVIEW, REVIEW_TODAY } from "./stub/fixtures";

const NOW = new Date(`${REVIEW_TODAY}T12:00:00Z`);

type DayCall = { date: string | null; professionalId: string | null };

function trackDayCalls(page: Page): DayCall[] {
  const calls: DayCall[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.pathname !== "/api/proxy/api/v1/appointments") return;
    if (url.searchParams.has("to")) return;
    calls.push({
      date: url.searchParams.get("date"),
      professionalId: url.searchParams.get("professional_id"),
    });
  });

  return calls;
}

const atTime = (page: Page, time: string) =>
  page.getByRole("button", { name: new RegExp(`^${time}`) });

const columnHeader = (page: Page, name: string) =>
  page
    .locator("div.font-semibold")
    .filter({ hasText: new RegExp(`^${name.replace(/\./g, "\\.")}$`) });

test("selecionar um profissional e voltar para todos troca o conjunto exibido na agenda", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "appointments-in-review" });
  await page.clock.setFixedTime(NOW);

  const calls = trackDayCalls(page);
  await page.goto("/appointments");
  await page.getByRole("button", { name: "Dia", exact: true }).click();

  await page.getByRole("button", { name: "Ir para a data" }).click();
  await expect(atTime(page, "09:00")).toHaveAccessibleName(/Ana Revisada/);
  await expect(atTime(page, "10:00")).toHaveAccessibleName(/Elisa Aguardando/);
  expect.soft(calls.at(-1)).toEqual({ date: "2026-09-09", professionalId: null });

  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: PROFESSIONAL_IN_REVIEW.name }).click();

  await expect(columnHeader(page, PROFESSIONAL_IN_REVIEW.name)).toBeVisible();
  await expect.soft(columnHeader(page, "Dra. E2E")).toHaveCount(0);
  await expect.soft(atTime(page, "09:00")).toHaveCount(0);
  await expect.soft(atTime(page, "10:00")).toHaveCount(0);
  await expect
    .poll(() => calls.at(-1))
    .toEqual({ date: "2026-09-09", professionalId: PROFESSIONAL_IN_REVIEW.id });

  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Todos os profissionais" }).click();

  await expect(atTime(page, "09:00")).toHaveAccessibleName(/Ana Revisada/);
  await expect.soft(atTime(page, "10:00")).toHaveAccessibleName(/Elisa Aguardando/);
  await expect.soft(columnHeader(page, "Dra. E2E")).toBeVisible();
  expect.soft(calls.filter((call) => call.date !== "2026-09-09")).toEqual([
    { date: REVIEW_TODAY, professionalId: null },
  ]);
});
