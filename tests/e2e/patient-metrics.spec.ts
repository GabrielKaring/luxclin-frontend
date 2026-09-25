import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { CLIENT_SUMMARY, IDS } from "./stub/fixtures";

const PROFILE_URL = `/patients/${IDS.client}`;
const RECORDS_URL = `/patients/${IDS.client}/records`;
const SUMMARY_PATH = `/api/proxy/api/v1/clients/${IDS.client}/summary`;
const METRIC_LABELS = ["Sessões totais", "Última visita", "Próxima", "Investimento total"];

const SCREENS = [
  { name: "prontuário", url: RECORDS_URL },
  { name: "perfil", url: PROFILE_URL },
];

const WITHOUT_APPOINTMENTS = {
  completed_sessions: 0,
  first_visit: null,
  last_visit: null,
  next_appointment: null,
  total_investment: 0,
};

const metricValue = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("xpath=following-sibling::dd");

const patientHeading = (page: Page): Locator =>
  page.getByRole("heading", { level: 1, name: "Paciente E2E" });

async function routeSummary(page: Page, handler: (route: Route) => Promise<void>): Promise<void> {
  await page.route(
    (url) => url.pathname === SUMMARY_PATH,
    (route) => (route.request().method() === "GET" ? handler(route) : route.fallback()),
  );
}

function fulfillSummary(route: Route, data: unknown): Promise<void> {
  return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });
}

for (const screen of SCREENS) {
  test(`o ${screen.name} mostra os quatro números do resumo e o mês da primeira visita no fuso da clínica`, async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(screen.url);

    await expect(patientHeading(page)).toBeVisible();
    await expect(metricValue(page, "Sessões totais")).toHaveText(
      String(CLIENT_SUMMARY.completed_sessions),
    );
    await expect(metricValue(page, "Última visita")).toHaveText("15/08/2026");
    await expect(metricValue(page, "Próxima")).toHaveText("30/09/2026 · 23:30");
    await expect(metricValue(page, "Investimento total")).toHaveText("R$ 720,00");
    await expect(page.getByText("Paciente desde jan/2024", { exact: true })).toBeVisible();
  });
}

test("paciente sem atendimento mostra zero, nenhuma visita, nada agendado e investimento zerado", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await routeSummary(page, (route) => fulfillSummary(route, WITHOUT_APPOINTMENTS));

  await page.goto(RECORDS_URL);

  await expect(metricValue(page, "Sessões totais")).toHaveText("0");
  await expect(metricValue(page, "Última visita")).toHaveText("Nenhuma ainda");
  await expect(metricValue(page, "Próxima")).toHaveText("Nenhuma agendada");
  await expect(metricValue(page, "Investimento total")).toHaveText("R$ 0,00");
  await expect(page.getByText("Paciente desde —", { exact: true })).toBeVisible();
});

test("enquanto o resumo carrega aparece o esqueleto, e os números entram quando ele responde", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  let release!: () => void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await routeSummary(page, async (route) => {
    await released;
    await fulfillSummary(route, CLIENT_SUMMARY);
  });

  await page.goto(RECORDS_URL);

  const loading = page.getByText("Carregando os números do paciente");
  await expect(loading).toBeAttached();
  await expect(page.getByText("Sessões totais", { exact: true })).toHaveCount(0);

  release();

  await expect(loading).toHaveCount(0);
  await expect(metricValue(page, "Sessões totais")).toHaveText(
    String(CLIENT_SUMMARY.completed_sessions),
  );
});

const FAILURES = [
  {
    status: 500,
    screen: "prontuário",
    url: RECORDS_URL,
    usable: (page: Page) => page.getByRole("tab", { name: /Histórico\s*3/ }),
  },
  {
    status: 404,
    screen: "perfil",
    url: PROFILE_URL,
    usable: (page: Page) => page.getByRole("tab", { name: /Agendamentos/ }),
  },
];

for (const failure of FAILURES) {
  test(`resumo com ${failure.status} deixa traço nos quatro números e no paciente desde, e o ${failure.screen} segue usável`, async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await routeSummary(page, (route) =>
      route.fulfill({
        status: failure.status,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "ERROR", message: "Falha." } }),
      }),
    );

    await page.goto(failure.url);

    for (const label of METRIC_LABELS) {
      await expect(metricValue(page, label)).toHaveText("—");
    }
    await expect(page.getByText("Paciente desde —", { exact: true })).toBeVisible();
    await expect(patientHeading(page)).toBeVisible();
    await expect(failure.usable(page)).toBeEnabled();
  });
}

test("finalizar o prontuário recarrega o resumo do paciente sem recarregar a página", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  let finalized = false;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/finalize")) finalized = true;
  });
  await routeSummary(page, (route) =>
    fulfillSummary(route, {
      ...CLIENT_SUMMARY,
      completed_sessions: finalized ? 8 : 7,
    }),
  );

  await page.goto(`${RECORDS_URL}?appointment=${IDS.appointmentDraft}`);
  await expect(metricValue(page, "Sessões totais")).toHaveText("7");

  await page.getByRole("button", { name: "Prontuário" }).click();
  const drawer = page.getByRole("dialog", { name: "Prontuário da sessão" });
  await drawer.getByRole("button", { name: "Finalizar", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Finalizar prontuário" })
    .getByRole("button", { name: "Finalizar prontuário" })
    .click();
  await expect(page.getByText("Prontuário finalizado.")).toBeVisible();

  await expect(metricValue(page, "Sessões totais")).toHaveText("8");
});

test("cancelar um agendamento na agenda faz o perfil mostrar o resumo novo ao voltar sem recarregar", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(new Date("2026-08-03T12:00:00Z"));
  let cancelled = false;
  page.on("request", (request) => {
    if (request.method() === "PATCH" && request.url().endsWith("/cancel")) cancelled = true;
  });
  await routeSummary(page, (route) =>
    fulfillSummary(route, {
      ...CLIENT_SUMMARY,
      next_appointment: cancelled ? null : CLIENT_SUMMARY.next_appointment,
    }),
  );

  await page.goto(PROFILE_URL);
  await expect(metricValue(page, "Próxima")).toHaveText("30/09/2026 · 23:30");

  await page.getByRole("link", { name: "Agenda", exact: true }).click();
  await page.getByRole("button", { name: /09:00.*Paciente E2E/ }).click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Cancelar agendamento", exact: true }).click();
  await panel.getByLabel("Motivo do cancelamento *").fill("Paciente pediu para remarcar");
  await panel.getByRole("button", { name: "Confirmar cancelamento", exact: true }).click();
  await expect(page.getByText("Agendamento cancelado.")).toBeVisible();

  await page.getByRole("link", { name: "Pacientes", exact: true }).click();
  await page.getByRole("link", { name: "Paciente E2E", exact: true }).click();

  await expect(patientHeading(page)).toBeVisible();
  await expect(metricValue(page, "Próxima")).toHaveText("Nenhuma agendada");
});
