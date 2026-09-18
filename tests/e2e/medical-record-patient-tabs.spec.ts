import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";

const TIMELINE_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;
const APPOINTMENTS_PATH = `/api/proxy/api/v1/clients/${IDS.client}/appointments`;
const PIXEL_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

type PhotoType = "before" | "after";

function photo(id: string, type: PhotoType) {
  return {
    id,
    type,
    url: PIXEL_PNG,
    thumbnail_url: PIXEL_PNG,
    created_at: "2026-07-15T13:00:00Z",
  };
}

function entry(index: number, photos: ReturnType<typeof photo>[] = []) {
  const suffix = String(index).padStart(2, "0");
  return {
    id: `eeeeeeee-eeee-4eee-8eee-eeeeeeeeee${suffix}`,
    appointment_id: `dddddddd-dddd-4ddd-8ddd-dddddddddd${suffix}`,
    date: "2026-07-15T17:00:00Z",
    procedure_name: `Sessão ${suffix}`,
    professional_name: "Dra. E2E",
    notes_summary: `Resumo da sessão ${suffix}.`,
    notes: `Resumo da sessão ${suffix}.`,
    skin_observations: [],
    applied_products: [],
    status: "finalized" as const,
    photos,
    addenda: [],
  };
}

type TimelinePages = { readonly pages: ReturnType<typeof entry>[][]; readonly total: number };

async function serveTimeline(page: Page, timeline: TimelinePages): Promise<void> {
  await page.route(
    (url) => url.pathname === TIMELINE_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const params = new URL(route.request().url()).searchParams;
      if (params.get("appointment_id") !== null) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [],
            meta: { current_page: 1, last_page: 1, per_page: 1, total: 0 },
          }),
        });
      }
      const current = Number(params.get("page") ?? 1);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: timeline.pages[current - 1] ?? [],
          meta: {
            current_page: current,
            last_page: timeline.pages.length,
            per_page: 20,
            total: timeline.total,
          },
        }),
      });
    }
  );
}

async function openPhotosTab(page: Page): Promise<void> {
  await page.goto(`/patients/${IDS.client}/records`);
  await page.getByRole("tab", { name: "Antes & depois" }).click();
}

const thumbnail = (page: Page, name: string): Locator =>
  page.getByRole("button").filter({ has: page.getByRole("img", { name, exact: true }) });

const gallery = (page: Page): Locator => page.getByRole("dialog");

const loadOlderButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Buscar em atendimentos anteriores", exact: true });

test("as fotos da sessão aparecem separadas em antes e depois e a miniatura abre a galeria", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await serveTimeline(page, {
    pages: [
      [
        entry(1, [
          photo("photo-before-1", "before"),
          photo("photo-before-2", "before"),
          photo("photo-after-1", "after"),
        ]),
        entry(2),
      ],
    ],
    total: 2,
  });

  await openPhotosTab(page);

  const session = page.getByRole("heading", { name: "Sessão 01" }).locator("..").locator("..");
  await expect(session.getByRole("heading", { name: "Antes", exact: true })).toBeVisible();
  await expect.soft(session.getByRole("heading", { name: "Depois", exact: true })).toBeVisible();
  await expect.soft(session.getByText("15/07/2026")).toBeVisible();
  await expect
    .soft(session.getByRole("img", { name: /^Foto antes \d+$/ }))
    .toHaveCount(2);
  await expect.soft(session.getByRole("img", { name: /^Foto depois \d+$/ })).toHaveCount(1);
  await expect.soft(page.getByRole("heading", { name: "Sessão 02" })).toHaveCount(0);

  await thumbnail(page, "Foto antes 1").click();

  await expect(gallery(page)).toBeVisible();
  await expect.soft(gallery(page).getByRole("heading", { name: "Sessão 01" })).toBeVisible();
  await expect
    .soft(gallery(page).getByText("Fotos do atendimento de 15/07/2026"))
    .toBeVisible();
  await expect.soft(gallery(page).getByRole("img", { name: /^Foto (antes|depois) \d+$/ })).toHaveCount(3);
});

test("sem foto na página carregada e com atendimentos por buscar, a aba não declara o paciente sem fotos", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await serveTimeline(page, {
    pages: [[entry(1), entry(2)], [entry(3, [photo("photo-after-3", "after")])]],
    total: 3,
  });

  await openPhotosTab(page);

  await expect(page.getByText("Nenhuma foto nos atendimentos carregados até aqui.")).toBeVisible();
  await expect.soft(page.getByText("Nenhuma foto registrada ainda")).toHaveCount(0);
  await expect(loadOlderButton(page)).toBeEnabled();

  await loadOlderButton(page).click();

  await expect(page.getByRole("img", { name: "Foto depois 1" })).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: "Sessão 03" })).toBeVisible();
  await expect
    .soft(page.getByText("Nenhuma foto nos atendimentos carregados até aqui."))
    .toHaveCount(0);
  await expect.soft(loadOlderButton(page)).toHaveCount(0);
});

test("a aba financeira lista os atendimentos concluídos com valor e resume o total numa página única", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const queries: URLSearchParams[] = [];
  await page.route(
    (url) => url.pathname === APPOINTMENTS_PATH,
    async (route: Route) => {
      if (route.request().method() !== "GET") return route.fallback();
      queries.push(new URL(route.request().url()).searchParams);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              id: "appointment-completed-1",
              status: "completed",
              starts_at: "2026-07-15T17:00:00Z",
              ends_at: "2026-07-15T18:00:00Z",
              price: "180.00",
              procedure: { id: IDS.procedure, name: "Limpeza de Pele" },
              professional: { id: IDS.professional, name: "Dra. Helena" },
            },
            {
              id: "appointment-completed-2",
              status: "completed",
              starts_at: "2026-06-10T17:00:00Z",
              ends_at: "2026-06-10T18:00:00Z",
              price: "250.50",
              procedure: { id: IDS.procedureSecond, name: "Drenagem Linfática" },
              professional: { id: IDS.professional, name: "Dra. Helena" },
            },
          ],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 2 },
        }),
      });
    }
  );

  await page.goto(`/patients/${IDS.client}/records`);
  await page.getByRole("tab", { name: "Financeiro" }).click();

  const items = page.getByRole("listitem").filter({ hasText: /R\$/ });
  await expect(items).toHaveCount(2);
  await expect
    .soft(items.first())
    .toContainText("Limpeza de Pele");
  await expect.soft(items.first()).toContainText("15/07/2026 · Dra. Helena");
  await expect.soft(items.first()).toContainText("R$ 180,00");
  await expect.soft(items.nth(1)).toContainText("R$ 250,50");
  await expect(page.getByText("Mostrando 1 a 2 de 2 atendimentos")).toBeVisible();
  await expect.soft(page.getByRole("navigation", { name: "Paginação" })).toHaveCount(0);
  expect.soft(queries.map((params) => params.get("status"))).toEqual(["completed"]);
  expect(queries[0].get("page")).toBe("1");
});
