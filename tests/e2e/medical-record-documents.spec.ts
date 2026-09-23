import { expect, test, type Response } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { CLIENT_DOCUMENTS, IDS } from "./stub/fixtures";

const DOCUMENTS_PATH = `/api/proxy/api/v1/clients/${IDS.client}/documents`;
const DROPZONE = /^Arraste o arquivo ou clique para selecionar/;

test("documento recusado na seleção não habilita o envio e o aceito sobe em multipart com categoria e nome", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.goto(`/patients/${IDS.client}/records`);
  await page.getByRole("tab", { name: "Documentos" }).click();

  const send = page.getByRole("button", { name: "Enviar documento", exact: true });
  await expect(page.getByLabel(DROPZONE)).toBeEnabled();
  await expect(send).toBeDisabled();

  const rejected = [
    {
      file: { name: "anotacoes.txt", mimeType: "text/plain", buffer: Buffer.from("texto") },
      warning: "Envie um PDF, JPEG ou PNG.",
    },
    {
      file: {
        name: "exame-grande.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
      },
      warning: "O arquivo passa de 10 MB.",
    },
  ];
  for (const { file, warning } of rejected) {
    await page.getByLabel(DROPZONE).setInputFiles(file);
    await expect(page.getByText(warning)).toBeVisible();
    await expect.soft(page.getByText(file.name)).toHaveCount(0);
    await expect.soft(send).toBeDisabled();
  }

  await page.getByLabel("Categoria *").selectOption("exam");
  await page.getByLabel("Nome", { exact: true }).fill("Hemograma completo");
  await page
    .getByLabel(DROPZONE)
    .setInputFiles({ name: "hemograma.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
  await expect(page.getByText("hemograma.pdf")).toBeVisible();

  const uploaded = page.waitForResponse(
    (response: Response) =>
      response.request().method() === "POST" && new URL(response.url()).pathname === DOCUMENTS_PATH,
  );
  await send.click();
  const response = await uploaded;
  await expect(page.getByText("Documento enviado.")).toBeVisible();

  expect.soft(response.request().headers()["content-type"]).toMatch(/^multipart\/form-data; boundary=/);
  expect(response.status()).toBe(201);
  const { data } = (await response.json()) as { data: Record<string, unknown> };
  expect.soft(data).toMatchObject({
    name: "Hemograma completo",
    category: "exam",
    mime_type: "application/pdf",
  });
  expect.soft(String(data.url)).toContain("/hemograma.pdf?");
  await expect.soft(page.getByText("hemograma.pdf")).toHaveCount(0);
  await expect.soft(send).toBeDisabled();
});

test("lixeira aparece só no documento que o profissional enviou, e o próprio é excluído depois da confirmação", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "professional" });
  const deletes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "DELETE") deletes.push(new URL(request.url()).pathname);
  });
  await page.goto(`/patients/${IDS.client}/records`);
  await page.getByRole("tab", { name: "Documentos" }).click();

  const [other, own] = CLIENT_DOCUMENTS;
  const items = page.getByRole("tabpanel").getByRole("listitem");
  await expect(items).toHaveCount(2);
  const otherItem = items.filter({ hasText: other.name });
  const ownItem = items.filter({ hasText: own.name });
  await expect.soft(otherItem).toContainText(other.category_label);
  await expect
    .soft(otherItem.getByRole("link", { name: `Abrir ${other.name}` }))
    .toHaveAttribute("href", other.url);
  await expect.soft(otherItem.getByRole("button", { name: `Excluir ${other.name}` })).toHaveCount(0);

  await ownItem.getByRole("button", { name: `Excluir ${own.name}` }).click();
  const confirm = page.getByRole("dialog", { name: "Excluir documento" });
  await expect(confirm).toContainText(own.name);
  expect(deletes).toEqual([]);

  await confirm.getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(page.getByText("Documento excluído.")).toBeVisible();
  expect(deletes).toEqual([`${DOCUMENTS_PATH}/${own.id}`]);
});
