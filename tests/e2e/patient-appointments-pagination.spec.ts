import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";

const APPOINTMENTS_PATTERN = /^\/api\/proxy\/api\/v1\/clients\/[^/]+\/appointments$/;

const isClientAppointments = (url: URL): boolean => APPOINTMENTS_PATTERN.test(url.pathname);

type Meta = { page: number; lastPage: number; perPage: number; total: number };

function appointmentsBody(procedures: readonly string[], pagination: Meta) {
  return {
    data: procedures.map((name, index) => ({
      id: `appointment-${pagination.page}-${index}`,
      status: "completed" as const,
      starts_at: "2026-08-01T13:00:00",
      ends_at: "2026-08-01T14:00:00",
      price: "180.00",
      procedure: { id: `procedure-${index}`, name },
      professional: { id: "professional-1", name: "Dra. Helena" },
    })),
    meta: {
      current_page: pagination.page,
      last_page: pagination.lastPage,
      per_page: pagination.perPage,
      total: pagination.total,
    },
  };
}

async function fulfillJson(route: Route, body: unknown): Promise<void> {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

function clientId(route: Route): string {
  return new URL(route.request().url()).pathname.split("/").at(-2) ?? "";
}

function pageNumber(route: Route): number {
  return Number(new URL(route.request().url()).searchParams.get("page") ?? "1");
}

function gate(): { held: Promise<void>; release: () => void } {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { held, release: () => release() };
}

const pageButton = (page: Page, number: number): Locator =>
  page.getByRole("button", { name: `Página ${number}`, exact: true });

test("trocar de paciente não mostra os atendimentos paginados do paciente anterior", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const slow = gate();

  await page.route(isClientAppointments, async (route) => {
    const paged = { page: pageNumber(route), lastPage: 2, perPage: 2, total: 3 };
    if (clientId(route) === IDS.clientInactive) {
      await slow.held;
      await fulfillJson(
        route,
        appointmentsBody(["Peeling do Inativo"], { ...paged, lastPage: 1, total: 1 }),
      );
      return;
    }
    if (paged.page === 2) {
      await fulfillJson(route, appointmentsBody(["Massagem Relaxante"], paged));
      return;
    }
    await fulfillJson(route, appointmentsBody(["Limpeza de Pele", "Drenagem Linfática"], paged));
  });

  await page.goto(`/patients/${IDS.client}`);
  await page.getByRole("tab", { name: /Agendamentos/ }).click();

  await expect(page.getByText("Limpeza de Pele")).toBeVisible();
  await expect.soft(page.getByText("Mostrando 1 a 2 de 3 atendimentos")).toBeVisible();

  await pageButton(page, 2).click();

  await expect(page.getByText("Massagem Relaxante")).toBeVisible();
  await expect.soft(page.getByText("Mostrando 3 a 3 de 3 atendimentos")).toBeVisible();
  await expect.soft(page.getByText("Limpeza de Pele")).toHaveCount(0);
  await expect.soft(pageButton(page, 2)).toHaveAttribute("aria-current", "page");

  await page.getByRole("complementary").getByRole("link", { name: "Pacientes" }).click();
  await page.getByRole("link", { name: "Paciente Inativo E2E", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Paciente Inativo E2E" })).toBeVisible();
  await page.getByRole("tab", { name: /Agendamentos/ }).click();

  await expect(page.getByText("Carregando os atendimentos")).toBeVisible();
  await expect.soft(page.getByText("Massagem Relaxante")).toHaveCount(0);
  await expect.soft(page.getByText(/Mostrando \d+ a \d+ de/)).toHaveCount(0);

  slow.release();

  await expect(page.getByText("Peeling do Inativo")).toBeVisible();
  await expect.soft(page.getByText("Mostrando 1 a 1 de 1 atendimentos")).toBeVisible();
});
