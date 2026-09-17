import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";
import { moneyRows } from "./fixtures/table";

// Sessão viva cujo perfil o backend recusa (403 em GET /me) é permissão
// ilegível, não permissão negada: a tela não sabe o que a pessoa pode. A
// mensagem não pode depender de como o usuário chegou — carga direta (a moldura
// intercepta) e clique num link (a moldura não re-executa, a página intercepta)
// têm de dizer a mesma coisa. E dizer "seu perfil não tem acesso, fale com um
// administrador" seria afirmar uma verificação que nunca aconteceu.

const APPOINTMENTS_URL = "/appointments";
const FINANCIAL_URL = "/financial";
const PATIENTS_URL = "/patients";
const PROFILE_URL = `/patients/${IDS.client}`;
const RECORDS_URL = `/patients/${IDS.client}/records`;
const SETTINGS_URL = "/settings";

const UNCONFIRMED_TITLE = "Não conseguimos confirmar seu acesso";
const UNCONFIRMED_MESSAGE =
  "Sua sessão está ativa, mas o sistema não conseguiu ler suas permissões.";
const NO_PERMISSION_TITLE = "Sem permissão de acesso";
// A orientação que só cabe quando a permissão foi de fato lida e negada. O texto
// do acesso não confirmado manda "falar com quem administra a clínica", então
// este trecho não casa com ele por acidente.
const ADMIN_ORIENTATION = /Fale com um administrador/;

const AGENDA_NOW = "2026-08-03T12:00:00Z";
/** Só o AgendaView traz a legenda de status — é o sinal de que a grade abriu. */
const AGENDA_LEGEND = "Legenda dos status da agenda";

/**
 * A transição do App Router só troca a URL quando o payload da rota chega, e no
 * servidor de desenvolvimento isso inclui compilar a rota — folga aqui evita que
 * o tempo de compilação vire veredito de comportamento.
 */
async function expectArrival(page: Page, path: string): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`${path}(\\?|$)`), { timeout: 15_000 });
}

const unconfirmed = (page: Page): Locator =>
  page.getByRole("heading", { name: UNCONFIRMED_TITLE, exact: true });

const noPermission = (page: Page): Locator =>
  page.getByRole("heading", { name: NO_PERMISSION_TITLE, exact: true });

const sidebar = (page: Page): Locator => page.getByRole("complementary");

const sidebarLink = (page: Page, name: string): Locator =>
  sidebar(page).getByRole("link", { name, exact: true });

/** Passa a recusar o perfil com a tela já aberta: a próxima navegação descobre. */
async function forbidProfile(context: BrowserContext, role: "admin" | "owner"): Promise<void> {
  await seedAuth(context, { role, fault: "me-forbidden" });
}

/**
 * O que toda tela negada por perfil ilegível deve dizer — e o que ela não pode
 * dizer, porque nenhuma permissão foi verificada.
 */
async function expectUnconfirmedCopy(page: Page, label: string): Promise<void> {
  await expect(unconfirmed(page), `título em ${label}`).toBeVisible();
  await expect
    .soft(page.getByText(UNCONFIRMED_MESSAGE, { exact: false }), `explicação em ${label}`)
    .toBeVisible();
  await expect.soft(noPermission(page), `negativa de permissão em ${label}`).toHaveCount(0);
  await expect
    .soft(page.getByText(ADMIN_ORIENTATION), `orientação de administrador em ${label}`)
    .toHaveCount(0);
}

/** Um atendimento concluído do dia — o único caminho de link para o prontuário. */
async function stubAgenda(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              id: IDS.appointment,
              status: "completed",
              starts_at: "2026-08-03T14:00:00Z",
              ends_at: "2026-08-03T15:00:00Z",
              notes: null,
              client_id: IDS.client,
              professional_id: IDS.professional,
              procedure_id: IDS.procedure,
              room_id: IDS.room,
              equipment_id: null,
              client: { id: IDS.client, name: "Paciente E2E" },
              professional: { id: IDS.professional, name: "Dra. E2E" },
              procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
              room: { id: IDS.room, name: "Sala 1" },
              created_at: "2026-08-01T12:00:00",
            },
          ],
        }),
      });
    },
  );
}

test.describe("perfil recusado na carga direta", () => {
  test("toda rota privada mostra a mesma mensagem de acesso não confirmado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "me-forbidden" });

    for (const url of [APPOINTMENTS_URL, FINANCIAL_URL, PROFILE_URL, RECORDS_URL, SETTINGS_URL]) {
      await page.goto(url);

      await expectUnconfirmedCopy(page, url);
      // Sem saber o papel, a moldura não monta navegação: um menu recortado
      // ao lado do aviso leria como falta de permissão.
      await expect.soft(sidebar(page), `navegação em ${url}`).toHaveCount(0);
    }
  });
});

test.describe("perfil recusado durante a navegação por link", () => {
  // A troca de segmento não re-executa a moldura, então quem responde é a
  // página. Como prova de que foi a página, a navegação da moldura continua de
  // pé: se a moldura tivesse re-executado, o menu teria desaparecido.

  test("a agenda clicada avisa do acesso não confirmado em vez de abrir a grade", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/dashboard");
    const agenda = sidebarLink(page, "Agenda");
    await expect(agenda).toBeVisible();

    await forbidProfile(context, "admin");
    await agenda.click();

    await expectArrival(page, APPOINTMENTS_URL);
    await expectUnconfirmedCopy(page, "agenda");
    await expect.soft(sidebar(page)).toBeVisible();
    // O cabeçalho da tela fica, para a pessoa saber onde está.
    await expect.soft(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
    // A grade não pode abrir: papel ilegível não é papel de leitura.
    await expect.soft(page.getByRole("group", { name: AGENDA_LEGEND })).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Novo agendamento" })).toHaveCount(0);
    await expect.soft(page.getByText("Seu perfil não tem acesso à agenda")).toHaveCount(0);
  });

  test("as comissões clicadas avisam do acesso não confirmado sem mostrar valores", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/dashboard");
    const financial = sidebarLink(page, "Comissões");
    await expect(financial).toBeVisible();

    await forbidProfile(context, "admin");
    await financial.click();

    await expectArrival(page, FINANCIAL_URL);
    await expectUnconfirmedCopy(page, "financeiro");
    await expect.soft(sidebar(page)).toBeVisible();
    // Sem o perfil não se sabe se a clínica trabalha com comissão: o título cai
    // no neutro em vez de afirmar um dos dois modelos.
    await expect.soft(page.getByRole("heading", { name: "Financeiro" })).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Comissões" })).toHaveCount(0);
    await expect.soft(page.getByRole("combobox", { name: "Mês" })).toHaveCount(0);
    await expect.soft(moneyRows(page)).toHaveCount(0);
  });

  test("a ficha do cliente aberta por clique avisa do acesso não confirmado sem expor o paciente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(PATIENTS_URL);
    const client = page.getByRole("link").filter({ hasText: "Paciente E2E" }).first();
    await expect(client).toBeVisible();

    await forbidProfile(context, "admin");
    await client.click();

    await expectArrival(page, PROFILE_URL);
    await expectUnconfirmedCopy(page, "ficha do cliente");
    await expect.soft(sidebar(page)).toBeVisible();
    // Dado de paciente com permissão ilegível é dado exposto sem autorização.
    await expect.soft(page.getByRole("tab", { name: "Dados cadastrais" })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Paciente E2E" })).toHaveCount(0);
  });

  test("o prontuário aberto pelo agendamento avisa do acesso não confirmado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(AGENDA_NOW));
    await stubAgenda(page);
    await page.goto(APPOINTMENTS_URL);

    await page.getByRole("button", { name: /10:00.*Paciente E2E/ }).click();
    const recordLink = page
      .getByRole("dialog")
      .getByRole("link", { name: "Prontuário", exact: true });
    await expect(recordLink).toBeVisible();

    await forbidProfile(context, "admin");
    await recordLink.click();

    await expectArrival(page, RECORDS_URL);
    await expectUnconfirmedCopy(page, "prontuário");
    await expect.soft(sidebar(page)).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Prontuário do paciente" })).toBeVisible();
    await expect
      .soft(page.getByText("Seu perfil não tem acesso ao prontuário dos pacientes", { exact: false }))
      .toHaveCount(0);
  });
});

test.describe("recurso negado pela API com o perfil lido", () => {
  // O outro 403: o perfil foi lido e o backend negou o recurso. Aqui a
  // permissão foi de fato verificada, então "sem permissão" é verdade e a
  // orientação de procurar um administrador é o próximo passo real — unificar
  // esta copy com a do acesso não confirmado apagaria a diferença.

  test("a agenda negada pela API segue mandando falar com um administrador", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await page.goto(APPOINTMENTS_URL);

    await expect(noPermission(page)).toBeVisible();
    await expect
      .soft(
        page.getByText(
          "Seu perfil não tem acesso à agenda da clínica. Fale com um administrador se precisar dele.",
        ),
      )
      .toBeVisible();
    await expect.soft(unconfirmed(page)).toHaveCount(0);
    await expect.soft(page.getByText(UNCONFIRMED_MESSAGE, { exact: false })).toHaveCount(0);
    // O perfil foi lido: a moldura montou a navegação normalmente.
    await expect.soft(sidebar(page)).toBeVisible();
  });

  test("o extrato de comissões negado pela API segue mandando falar com um administrador", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "commissions-forbidden" });
    await page.goto(FINANCIAL_URL);

    await expect(
      page.getByRole("heading", { name: "Você não tem acesso ao módulo financeiro" }),
    ).toBeVisible();
    await expect.soft(page.getByText(ADMIN_ORIENTATION)).toBeVisible();
    await expect.soft(unconfirmed(page)).toHaveCount(0);
    await expect.soft(page.getByText(UNCONFIRMED_MESSAGE, { exact: false })).toHaveCount(0);
    await expect.soft(sidebar(page)).toBeVisible();
  });
});
