import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";

const SETTINGS_ROUTE = "**/api/proxy/api/v1/clinic/settings";

type PayloadDay = {
  weekday: number;
  is_open: boolean;
  opening_time: string | null;
  closing_time: string | null;
};

type PutBody = { timezone: string; business_hours: PayloadDay[] };

const BASELINE_HOURS: PayloadDay[] = [
  { weekday: 0, is_open: false, opening_time: null, closing_time: null },
  { weekday: 1, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 2, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 3, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 4, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 5, is_open: true, opening_time: "08:00", closing_time: "18:00" },
  { weekday: 6, is_open: true, opening_time: "08:00", closing_time: "12:00" },
];

const BASELINE = {
  id: "clinic-e2e",
  timezone: "America/Sao_Paulo",
  uses_commission: true,
  business_hours: BASELINE_HOURS,
};

function json(body: unknown, status = 200) {
  return { status, contentType: "application/json", body: JSON.stringify(body) };
}

type SaveResult = { flagged?: { weekday: number; count: number }[] } | "erro";

/**
 * Amarra a leitura à configuração inicial e devolve, no salvamento, a grade que
 * acabou de ser enviada. Os contadores permitem afirmar quantas leituras e
 * quantos salvamentos de fato saíram do navegador.
 */
async function stageSettings(
  page: Page,
  outcome: SaveResult,
): Promise<() => { gets: number; puts: number }> {
  const counts = { gets: 0, puts: 0 };

  await page.route(SETTINGS_ROUTE, async (route) => {
    const request = route.request();

    if (request.method() === "PUT") {
      counts.puts += 1;
      if (outcome === "erro") {
        await route.fulfill(
          json({ error: true, code: "SERVER_ERROR", message: "Falha ao salvar." }, 500),
        );
        return;
      }
      const sent = JSON.parse(request.postData() ?? "null") as PutBody;
      await route.fulfill(
        json({
          data: {
            id: BASELINE.id,
            timezone: sent.timezone,
            uses_commission: BASELINE.uses_commission,
            business_hours: sent.business_hours,
            ...(outcome.flagged ? { flagged_for_review: outcome.flagged } : {}),
          },
        }),
      );
      return;
    }

    counts.gets += 1;
    await route.fulfill(json({ data: BASELINE }));
  });

  return () => ({ ...counts });
}

const REVIEW_TITLE = "Agendamentos precisam de revisão";

/** Sai de configurações e volta pela barra lateral, sem recarregar a página. */
async function leaveAndReturn(page: Page) {
  await page.getByRole("link", { name: "Agenda" }).click();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Configurações" })).toHaveCount(0);

  await page.getByRole("link", { name: "Configurações" }).click();
  await expect(
    page.getByRole("heading", { name: "Dias e horários de atendimento" }),
  ).toBeVisible();
}

test.describe("configurações — o que a tela reencontra depois de salvar", () => {
  test("voltar para a tela sem recarregar mostra a grade e o fuso salvos, e não repete o aviso de revisão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const counts = await stageSettings(page, { flagged: [{ weekday: 6, count: 2 }] });

    await page.goto("/settings");
    await expect(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");
    await expect(page.getByLabel("Fuso horário")).toHaveValue("America/Sao_Paulo");

    // Duas naturezas de alteração no mesmo salvamento: a grade semanal e o fuso.
    await page.getByLabel("Fechamento de Sábado").selectOption("16:00");
    await page.getByLabel("Abertura de Segunda-feira").selectOption("07:00");
    await page.getByLabel("Fuso horário").selectOption("America/Manaus");

    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Dias de atendimento atualizados.")).toBeVisible();
    await expect(page.getByText(REVIEW_TITLE, { exact: true })).toBeVisible();

    const afterSave = counts();
    await leaveAndReturn(page);

    // A leitura não foi refeita — logo, isto é o que o salvamento deixou guardado.
    await expect.poll(() => counts().gets).toBe(afterSave.gets);
    await expect(page.getByLabel("Fechamento de Sábado")).toHaveValue("16:00");
    await expect.soft(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("07:00");
    await expect.soft(page.getByLabel("Fuso horário")).toHaveValue("America/Manaus");
    // Os dias que ninguém tocou continuam como o backend os devolveu.
    await expect.soft(page.getByLabel("Fechamento de Quarta-feira")).toHaveValue("18:00");
    await expect
      .soft(page.getByRole("checkbox", { name: "Domingo", exact: true }))
      .not.toBeChecked();

    // O aviso é efeito daquele salvamento, não estado da clínica: quem apenas
    // abre a tela depois não pode ser avisado de novo do mesmo reagendamento.
    await expect(page.getByText(REVIEW_TITLE, { exact: true })).toHaveCount(0);
    // E nada disso disparou um segundo salvamento.
    expect(counts().puts).toBe(1);
  });

  test("salvamento que falha não guarda a alteração: ao voltar, a tela mostra o que o backend tem", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const counts = await stageSettings(page, "erro");

    await page.goto("/settings");
    await expect(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");

    await page.getByLabel("Fechamento de Sábado").selectOption("16:00");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Erro ao salvar as configurações da clínica.")).toBeVisible();

    // Enquanto a pessoa continua na tela, a alteração recusada segue no formulário
    // para ser corrigida ou tentada de novo.
    await expect(page.getByLabel("Fechamento de Sábado")).toHaveValue("16:00");

    await leaveAndReturn(page);

    // Sair descarta o rascunho: guardar um salvamento recusado faria a tela
    // afirmar uma configuração que a clínica não tem.
    await expect(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");
    await expect.soft(page.getByText(REVIEW_TITLE, { exact: true })).toHaveCount(0);
    expect(counts().puts).toBe(1);
  });
});
