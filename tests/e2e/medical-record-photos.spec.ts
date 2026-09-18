import {
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Locator,
  type Page,
  type Route,
} from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  IDS,
  TIMELINE,
  accessTokenFor,
  delayedRefreshToken,
  refreshTokenWithStatus,
  taggedRefreshToken,
} from "./stub/fixtures";

const TIMELINE_URL_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;
const DRAFT_RECORD_PATH = `/api/proxy/api/v1/records/${IDS.recordDraft}`;
const DRAFT_PHOTOS_PATH = `/api/proxy/api/v1/appointments/${IDS.appointmentDraft}/records/${IDS.recordDraft}/photos`;

// PNG 1x1: arquivo real e minúsculo, abaixo do limite que dispara a compressão.
const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
const PIXEL_PNG = `data:image/png;base64,${PNG_BYTES.toString("base64")}`;

const PNG_FILE = { name: "antes.png", mimeType: "image/png", buffer: PNG_BYTES };
const SECOND_PNG_FILE = { name: "antes-2.png", mimeType: "image/png", buffer: PNG_BYTES };
const JPEG_FILE = { name: "antes.jpg", mimeType: "image/jpeg", buffer: PNG_BYTES };
const HEIC_FILE = { name: "antes.heic", mimeType: "image/heic", buffer: PNG_BYTES };
const PDF_FILE = { name: "termo.pdf", mimeType: "application/pdf", buffer: PNG_BYTES };

const DROPZONE_LABEL = "Arraste imagens ou clique para selecionar";
const NO_PHOTOS_NOTICE = "Nenhuma foto registrada";
const TYPE_EMPTY_NOTICE = { Antes: "Nenhuma foto de antes registrada", Depois: "Nenhuma foto de depois registrada" };
const ANY_EMPTY_NOTICE = /Nenhuma foto.*registrada/;
const REJECTED_FORMAT_WARNING = "Apenas imagens JPEG ou PNG são aceitas.";
const UPLOAD_ERROR = "O arquivo enviado não é uma imagem válida.";

type SavedPhoto = {
  id: string;
  type: "before" | "after";
  url: string;
  thumbnail_url: string;
  created_at: string;
};

function savedPhoto(id: string, type: "before" | "after"): SavedPhoto {
  return {
    id,
    type,
    url: PIXEL_PNG,
    thumbnail_url: PIXEL_PNG,
    created_at: "2026-07-15T10:00:00",
  };
}

function dialog(page: Page): Locator {
  return page.getByRole("dialog");
}

/** Bloco de fotos de um dos tipos: o `div` cujo título direto é "Fotos — <tipo>". */
function photoSection(page: Page, label: "Antes" | "Depois"): Locator {
  return dialog(page).locator(`div:has(> span:text-is("Fotos — ${label}"))`);
}

function savedThumbnails(page: Page, label: "Antes" | "Depois"): Locator {
  return photoSection(page, label).getByRole("img", { name: /^Foto (antes|depois) \d+$/ });
}

function dropzone(page: Page, label: "Antes" | "Depois"): Locator {
  return photoSection(page, label).getByLabel(DROPZONE_LABEL);
}

function sendButton(page: Page, label: "Antes" | "Depois"): Locator {
  return photoSection(page, label).getByRole("button", { name: /^Enviar/ });
}

function uploadAlert(page: Page, label: "Antes" | "Depois"): Locator {
  return photoSection(page, label).getByRole("alert");
}

/** O aviso único fica fora dos blocos, então é buscado no diálogo inteiro. */
function noPhotosNotice(page: Page): Locator {
  return dialog(page).getByText(NO_PHOTOS_NOTICE, { exact: true });
}

function emptyNoticesIn(page: Page, label: "Antes" | "Depois"): Locator {
  return photoSection(page, label).getByText(ANY_EMPTY_NOTICE);
}

function recordsUrl(appointment: string): string {
  const params = new URLSearchParams({ appointment });
  return `/patients/${IDS.client}/records?${params.toString()}`;
}

async function openDrawer(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Prontuário" }).click();
  await expect(dialog(page)).toBeVisible();
}

/** Serve a linha do tempo do stub trocando as fotos do prontuário em rascunho. */
async function stubDraftPhotos(
  page: Page,
  photosFor: () => SavedPhoto[],
): Promise<void> {
  await page.route(
    (url) => url.pathname === TIMELINE_URL_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const data = TIMELINE.map((entry) =>
        entry.id === IDS.recordDraft ? { ...entry, photos: photosFor() } : entry,
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data,
          meta: { current_page: 1, last_page: 1, per_page: 20, total: data.length },
        }),
      });
    },
  );
}

async function stubPhotoUpload(
  page: Page,
  handler: (route: Route) => Promise<void>,
): Promise<void> {
  await page.route(
    (url) => url.pathname === DRAFT_PHOTOS_PATH,
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      await handler(route);
    },
  );
}

async function failUploadOnce(page: Page, message: string, attempts: { count: number }): Promise<void> {
  await stubPhotoUpload(page, async (route) => {
    attempts.count += 1;
    if (attempts.count === 1) {
      await route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify(apiError("VALIDATION_ERROR", message)),
      });
      return;
    }
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ data: {} }) });
  });
}

async function failUpload(page: Page, message: string): Promise<void> {
  await stubPhotoUpload(page, async (route) => {
    await route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify(apiError("VALIDATION_ERROR", message)),
    });
  });
}

/** Abre o prontuário em rascunho, que ainda aceita novos envios de foto. */
async function openDraftRecord(page: Page): Promise<void> {
  await page.goto(recordsUrl(IDS.appointmentDraft));
  await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();
  await openDrawer(page);
  await expect(photoSection(page, "Antes")).toBeVisible();
}

/** Abre o prontuário finalizado, imutável. */
async function openFinalizedRecord(page: Page, appointment: string = IDS.appointment): Promise<void> {
  await page.goto(recordsUrl(appointment));
  await openDrawer(page);
  await expect(page.getByText("Prontuário finalizado — somente leitura.")).toBeVisible();
}

// ---------------------------------------------------------------------------
// Fotos já gravadas no prontuário
// ---------------------------------------------------------------------------

test.describe("prontuário — fotos já registradas", () => {
  test("bloco Antes lista uma miniatura por foto gravada do tipo antes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftPhotos(page, () => [
      savedPhoto("photo-antes-1", "before"),
      savedPhoto("photo-antes-2", "before"),
      savedPhoto("photo-depois-1", "after"),
    ]);
    await openDraftRecord(page);

    await expect(savedThumbnails(page, "Antes")).toHaveCount(2);
    await expect(photoSection(page, "Antes").getByRole("img", { name: "Foto antes 1" })).toBeVisible();
    await expect(photoSection(page, "Antes").getByRole("img", { name: "Foto antes 2" })).toBeVisible();
  });

  test("bloco Depois ignora as fotos gravadas como antes", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftPhotos(page, () => [
      savedPhoto("photo-antes-1", "before"),
      savedPhoto("photo-antes-2", "before"),
      savedPhoto("photo-depois-1", "after"),
    ]);
    await openDraftRecord(page);

    await expect(savedThumbnails(page, "Depois")).toHaveCount(1);
    await expect(photoSection(page, "Depois").getByRole("img", { name: "Foto depois 1" })).toBeVisible();
  });

  test("só o bloco Depois avisa a ausência quando existe foto de antes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftPhotos(page, () => [savedPhoto("photo-antes-1", "before")]);
    await openDraftRecord(page);

    await expect.soft(emptyNoticesIn(page, "Depois")).toHaveText(TYPE_EMPTY_NOTICE.Depois);
    await expect.soft(savedThumbnails(page, "Depois")).toHaveCount(0);
    await expect.soft(emptyNoticesIn(page, "Antes")).toHaveCount(0);
    await expect.soft(savedThumbnails(page, "Antes")).toHaveCount(1);
    await expect(noPhotosNotice(page)).toHaveCount(0);
  });

  test("só o bloco Antes avisa a ausência quando existe foto de depois", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftPhotos(page, () => [savedPhoto("photo-depois-1", "after")]);
    await openDraftRecord(page);

    await expect.soft(emptyNoticesIn(page, "Antes")).toHaveText(TYPE_EMPTY_NOTICE.Antes);
    await expect.soft(savedThumbnails(page, "Antes")).toHaveCount(0);
    await expect.soft(emptyNoticesIn(page, "Depois")).toHaveCount(0);
    await expect.soft(savedThumbnails(page, "Depois")).toHaveCount(1);
    await expect(noPhotosNotice(page)).toHaveCount(0);
  });

  test("prontuário sem nenhuma foto avisa a ausência uma única vez", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openDraftRecord(page);

    await expect.soft(noPhotosNotice(page)).toHaveCount(1);
    await expect.soft(emptyNoticesIn(page, "Antes")).toHaveCount(0);
    await expect(emptyNoticesIn(page, "Depois")).toHaveCount(0);
  });

  test("prontuário com foto dos dois tipos não avisa ausência", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftPhotos(page, () => [
      savedPhoto("photo-antes-1", "before"),
      savedPhoto("photo-depois-1", "after"),
    ]);
    await openDraftRecord(page);

    await expect.soft(savedThumbnails(page, "Antes")).toHaveCount(1);
    await expect.soft(savedThumbnails(page, "Depois")).toHaveCount(1);
    await expect(dialog(page).getByText(ANY_EMPTY_NOTICE)).toHaveCount(0);
  });

  test("prontuário finalizado sem fotos avisa a ausência uma única vez e sem área de envio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFinalizedRecord(page, IDS.appointmentNoAddenda);

    await expect.soft(noPhotosNotice(page)).toHaveCount(1);
    await expect.soft(emptyNoticesIn(page, "Antes")).toHaveCount(0);
    await expect.soft(emptyNoticesIn(page, "Depois")).toHaveCount(0);
    await expect.soft(dropzone(page, "Antes")).toHaveCount(0);
    await expect(dropzone(page, "Depois")).toHaveCount(0);
  });

  test("prontuário finalizado exibe as miniaturas gravadas", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFinalizedRecord(page);

    await expect(photoSection(page, "Antes").getByRole("img", { name: "Foto antes 1" })).toBeVisible();
    await expect(photoSection(page, "Depois").getByRole("img", { name: "Foto depois 1" })).toBeVisible();
  });

  test("prontuário finalizado não oferece área de envio de novas fotos", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFinalizedRecord(page);

    await expect(dropzone(page, "Antes")).toHaveCount(0);
    await expect(dropzone(page, "Depois")).toHaveCount(0);
  });

  test("prontuário em rascunho mantém a área de envio acima das miniaturas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftPhotos(page, () => [savedPhoto("photo-antes-1", "before")]);
    await openDraftRecord(page);

    await expect(savedThumbnails(page, "Antes")).toHaveCount(1);
    await expect(dropzone(page, "Antes")).toBeAttached();
  });
});

// ---------------------------------------------------------------------------
// Envio de fotos bem-sucedido
// ---------------------------------------------------------------------------

test.describe("prontuário — envio de fotos", () => {
  test("envio concluído confirma o sucesso ao profissional", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect(page.getByText("Fotos enviadas.")).toBeVisible();
  });

  test("miniatura da foto enviada aparece sem recarregar a página", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let persisted = false;
    await stubDraftPhotos(page, () => (persisted ? [savedPhoto("photo-nova", "before")] : []));
    await stubPhotoUpload(page, async (route) => {
      persisted = true;
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ data: {} }) });
    });
    await openDraftRecord(page);
    await expect(noPhotosNotice(page)).toHaveCount(1);
    // Marca a sessão de página atual: um reload apagaria o marcador.
    await page.evaluate(() => Object.assign(window, { __e2eSamePage: true }));

    await dropzone(page, "Antes").setInputFiles([PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect.soft(photoSection(page, "Antes").getByRole("img", { name: "Foto antes 1" })).toBeVisible();
    // A primeira foto tira o prontuário do estado "sem nenhuma foto".
    await expect.soft(noPhotosNotice(page)).toHaveCount(0);
    await expect.soft(emptyNoticesIn(page, "Depois")).toHaveText(TYPE_EMPTY_NOTICE.Depois);
    expect(await page.evaluate(() => "__e2eSamePage" in window)).toBe(true);
  });

  test("lote enviado com sucesso sai da fila de envio", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE, SECOND_PNG_FILE]);
    await expect(sendButton(page, "Antes")).toHaveText(/Enviar 2 foto\(s\)/);
    await sendButton(page, "Antes").click();

    await expect(page.getByText("Fotos enviadas.")).toBeVisible();
    await expect(sendButton(page, "Antes")).toHaveCount(0);
    await expect(photoSection(page, "Antes").getByRole("img", { name: "pré-visualização" })).toHaveCount(0);
  });

  test("envio no bloco Antes não mexe na fila do bloco Depois", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openDraftRecord(page);

    await dropzone(page, "Depois").setInputFiles([PNG_FILE]);
    await dropzone(page, "Antes").setInputFiles([SECOND_PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect(page.getByText("Fotos enviadas.")).toBeVisible();
    await expect(sendButton(page, "Depois")).toHaveText(/Enviar 1 foto\(s\)/);
  });
});

// ---------------------------------------------------------------------------
// Falha no envio: lote atômico, erro na própria interface
// ---------------------------------------------------------------------------

test.describe("prontuário — falha no envio de fotos", () => {
  test("mensagem devolvida pela API aparece na própria interface", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await failUpload(page, UPLOAD_ERROR);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect(uploadAlert(page, "Antes")).toHaveText(UPLOAD_ERROR);
  });

  test("falha no envio não é anunciada por toast", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await failUpload(page, UPLOAD_ERROR);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect(uploadAlert(page, "Antes")).toBeVisible();
    // Um toast de erro somaria uma segunda ocorrência da mesma mensagem na tela.
    await expect(page.getByText(UPLOAD_ERROR)).toHaveCount(1);
    await expect(page.getByText("Fotos enviadas.")).toHaveCount(0);
  });

  test("lote recusado permanece na fila e o botão oferece o reenvio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await failUpload(page, UPLOAD_ERROR);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE, SECOND_PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect(sendButton(page, "Antes")).toHaveText(/Enviar novamente 2 foto\(s\)/);
    await expect(photoSection(page, "Antes").getByRole("img", { name: "pré-visualização" })).toHaveCount(2);
  });

  test("fotos gravadas em envios anteriores continuam visíveis após a falha", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftPhotos(page, () => [savedPhoto("photo-antiga", "before")]);
    await failUpload(page, UPLOAD_ERROR);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect(uploadAlert(page, "Antes")).toBeVisible();
    await expect(savedThumbnails(page, "Antes")).toHaveCount(1);
  });

  test("reenviar o lote recusado grava as fotos e limpa o erro", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const attempts = { count: 0 };
    await failUploadOnce(page, UPLOAD_ERROR, attempts);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE]);
    await sendButton(page, "Antes").click();
    await expect(uploadAlert(page, "Antes")).toBeVisible();

    await sendButton(page, "Antes").click();

    await expect(page.getByText("Fotos enviadas.")).toBeVisible();
    await expect(uploadAlert(page, "Antes")).toHaveCount(0);
    expect(attempts.count).toBe(2);
  });

  test("remover uma das fotos pendentes mantém o erro enquanto sobra lote", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await failUpload(page, UPLOAD_ERROR);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE, SECOND_PNG_FILE]);
    await sendButton(page, "Antes").click();
    await expect(uploadAlert(page, "Antes")).toBeVisible();

    await photoSection(page, "Antes").getByRole("button", { name: "Remover foto 1" }).click();

    await expect(photoSection(page, "Antes").getByRole("img", { name: "pré-visualização" })).toHaveCount(1);
    await expect(uploadAlert(page, "Antes")).toHaveText(UPLOAD_ERROR);
  });

  test("remover a última foto pendente limpa a mensagem de erro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await failUpload(page, UPLOAD_ERROR);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE, SECOND_PNG_FILE]);
    await sendButton(page, "Antes").click();
    await expect(uploadAlert(page, "Antes")).toBeVisible();

    await photoSection(page, "Antes").getByRole("button", { name: "Remover foto 1" }).click();
    await photoSection(page, "Antes").getByRole("button", { name: "Remover foto 1" }).click();

    await expect(uploadAlert(page, "Antes")).toHaveCount(0);
    await expect(sendButton(page, "Antes")).toHaveCount(0);
  });

  test("falha no bloco Antes não contamina o bloco Depois", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await failUpload(page, UPLOAD_ERROR);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE]);
    await sendButton(page, "Antes").click();
    await expect(uploadAlert(page, "Antes")).toBeVisible();

    await expect(uploadAlert(page, "Depois")).toHaveCount(0);
  });

  test("erro de rede no envio também é mostrado na interface", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await stubPhotoUpload(page, async (route) => {
      await route.abort("failed");
    });
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect(uploadAlert(page, "Antes")).toHaveText("Erro de rede ao enviar as fotos.");
    await expect(sendButton(page, "Antes")).toHaveText(/Enviar novamente 1 foto\(s\)/);
  });
});

// ---------------------------------------------------------------------------
// Formatos aceitos: a recusa acontece na seleção, antes de qualquer envio
// ---------------------------------------------------------------------------

type ProxyCall = { method: string; path: string };

function capturePhotoUploads(page: Page): ProxyCall[] {
  const calls: ProxyCall[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname === DRAFT_PHOTOS_PATH) calls.push({ method: request.method(), path: pathname });
  });
  return calls;
}

test.describe("prontuário — formatos aceitos de foto", () => {
  test("arquivo fora de JPEG e PNG é recusado com aviso na seleção", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([HEIC_FILE]);

    await expect(page.getByText(REJECTED_FORMAT_WARNING)).toBeVisible();
  });

  test("arquivo de formato recusado não entra na fila de envio", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([HEIC_FILE]);

    await expect(page.getByText(REJECTED_FORMAT_WARNING)).toBeVisible();
    await expect(sendButton(page, "Antes")).toHaveCount(0);
    await expect(photoSection(page, "Antes").getByRole("img", { name: "pré-visualização" })).toHaveCount(0);
  });

  test("arquivo de formato recusado não chega a ser enviado à API", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const uploads = capturePhotoUploads(page);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PDF_FILE]);
    await expect(page.getByText(REJECTED_FORMAT_WARNING)).toBeVisible();

    expect(uploads).toEqual([]);
  });

  test("seleção mista mantém só a imagem em formato aceito", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE, HEIC_FILE]);

    await expect(page.getByText(REJECTED_FORMAT_WARNING)).toBeVisible();
    await expect(sendButton(page, "Antes")).toHaveText(/Enviar 1 foto\(s\)/);
  });

  test("JPEG é aceito na seleção sem aviso de formato", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([JPEG_FILE]);

    await expect(sendButton(page, "Antes")).toHaveText(/Enviar 1 foto\(s\)/);
    await expect(page.getByText(REJECTED_FORMAT_WARNING)).toHaveCount(0);
  });
});

const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;

async function seedSession(context: BrowserContext, refresh: string): Promise<void> {
  const base = { domain: "localhost", path: "/", httpOnly: false as const };
  await context.addCookies([
    { name: "access_token", value: accessTokenFor("admin"), ...base },
    { name: "refresh_token", value: refresh, ...base },
  ]);
}

async function backendRenewalsOf(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(`${STUB_URL}/__e2e/refresh-calls`);
  const { tokens } = (await response.json()) as { tokens: string[] };
  return tokens.filter((value) => value === token).length;
}

function trackRenewals(page: Page): string[] {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/auth/refresh-token") calls.push(request.method());
  });
  return calls;
}

function expiredTogether(total: number): { expire: (route: Route) => Promise<void> } {
  let arrived = 0;
  let ready: () => void;
  const all = new Promise<void>((resolve) => {
    ready = resolve;
  });
  return {
    expire: async (route: Route) => {
      arrived += 1;
      if (arrived === total) ready();
      await all;
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify(apiError("UNAUTHENTICATED", "Não autenticado.")),
      });
    },
  };
}

async function expireSessionOnFirstUpload(page: Page, attempts: { count: number }): Promise<void> {
  await stubPhotoUpload(page, async (route) => {
    attempts.count += 1;
    if (attempts.count > 1) return route.fallback();
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify(apiError("UNAUTHENTICATED", "Não autenticado.")),
    });
  });
}

test.describe("prontuário — envio de fotos com a sessão expirada", () => {
  test("401 no meio do envio renova a sessão uma vez, reenvia o lote e mantém o profissional na tela", async ({
    page,
    context,
    request,
  }) => {
    const refresh = taggedRefreshToken("admin", `upload-401-${test.info().testId}`);
    await seedSession(context, refresh);
    const renewals = trackRenewals(page);
    const attempts = { count: 0 };
    await expireSessionOnFirstUpload(page, attempts);
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE, SECOND_PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect(page.getByText("Fotos enviadas.")).toBeVisible();
    expect.soft(attempts.count, "tentativas de envio").toBe(2);
    expect.soft(renewals, "renovações pedidas pelo navegador").toEqual(["POST"]);
    expect.soft(await backendRenewalsOf(request, refresh), "renovações no backend").toBe(1);
    await expect.soft(page).toHaveURL(recordsUrl(IDS.appointmentDraft));
    await expect.soft(uploadAlert(page, "Antes")).toHaveCount(0);
    await expect(
      photoSection(page, "Antes").getByRole("img", { name: "pré-visualização" }),
    ).toHaveCount(0);
  });

  test("401 do envio junto do 401 de outra requisição coalesce numa renovação só", async ({
    page,
    context,
    request,
  }) => {
    const refresh = delayedRefreshToken("admin", `upload-coalesce-${test.info().testId}`, 1_000);
    await seedSession(context, refresh);
    const renewals = trackRenewals(page);
    const uploads = { count: 0 };
    const saves = { count: 0 };
    const arrivals = expiredTogether(2);
    await stubPhotoUpload(page, async (route) => {
      uploads.count += 1;
      if (uploads.count > 1) return route.fallback();
      await arrivals.expire(route);
    });
    await page.route(
      (url) => url.pathname === DRAFT_RECORD_PATH,
      async (route) => {
        if (route.request().method() !== "PUT") return route.fallback();
        saves.count += 1;
        if (saves.count > 1) return route.fallback();
        await arrivals.expire(route);
      },
    );
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE]);
    await dialog(page).getByLabel("Evolução clínica *").fill("Sessão registrada com fotos.");
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();
    await sendButton(page, "Antes").click();

    await expect(page.getByText("Fotos enviadas.")).toBeVisible();
    await expect(page.getByText("Prontuário atualizado.")).toBeVisible();
    expect.soft(uploads.count, "tentativas de envio").toBe(2);
    expect.soft(saves.count, "tentativas de gravação").toBe(2);
    expect.soft(renewals, "renovações pedidas pelo navegador").toEqual(["POST"]);
    expect(await backendRenewalsOf(request, refresh), "renovações no backend").toBe(1);
  });

  test("renovação indisponível durante o envio preserva o lote na tela sem levar ao login", async ({
    page,
    context,
  }) => {
    await seedSession(context, refreshTokenWithStatus(500, `upload-sem-renovacao-${test.info().testId}`));
    const attempts = { count: 0 };
    await stubPhotoUpload(page, async (route) => {
      attempts.count += 1;
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify(apiError("UNAUTHENTICATED", "Não autenticado.")),
      });
    });
    await openDraftRecord(page);

    await dropzone(page, "Antes").setInputFiles([PNG_FILE, SECOND_PNG_FILE]);
    await sendButton(page, "Antes").click();

    await expect(uploadAlert(page, "Antes")).toHaveText(
      /não foi possível renovar sua sessão.*tente novamente/i,
    );
    await expect.soft(sendButton(page, "Antes")).toHaveText(/Enviar novamente 2 foto\(s\)/);
    await expect
      .soft(photoSection(page, "Antes").getByRole("img", { name: "pré-visualização" }))
      .toHaveCount(2);
    await expect.soft(page).toHaveURL(recordsUrl(IDS.appointmentDraft));
    expect(attempts.count, "tentativas de envio").toBe(1);
  });
});
