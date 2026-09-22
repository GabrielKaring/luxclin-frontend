import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { CLIENT_NOTES, IDS } from "./stub/fixtures";

const NOTES_PATH = `/api/proxy/api/v1/clients/${IDS.client}/notes`;

type NoteWrite = { method: string; path: string; body: unknown };

function trackNoteWrites(page: Page): NoteWrite[] {
  const writes: NoteWrite[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" || !url.pathname.startsWith(NOTES_PATH)) return;
    writes.push({
      method: request.method(),
      path: url.pathname,
      body: request.postData() ? request.postDataJSON() : null,
    });
  });

  return writes;
}

test("anotação de outro autor fica sem editar e excluir, e a própria é criada, corrigida e excluída", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "professional" });
  const writes = trackNoteWrites(page);
  await page.goto(`/patients/${IDS.client}/records`);
  await page.getByRole("tab", { name: "Anotações clínicas" }).click();

  const notes = page.getByRole("tabpanel").getByRole("listitem");
  const [own, other] = CLIENT_NOTES;
  await expect(notes).toHaveCount(2);
  await expect.soft(notes.nth(0)).toContainText(own.content);
  await expect.soft(notes.nth(1)).toContainText(other.content);
  await expect.soft(notes.nth(1)).toContainText("Admin E2E");
  await expect.soft(notes.nth(1)).toContainText("· editada");
  await expect.soft(notes.nth(1).getByRole("button")).toHaveCount(0);
  await expect.soft(notes.nth(0).getByRole("button", { name: "Editar anotação" })).toBeVisible();
  await expect.soft(notes.nth(0).getByRole("button", { name: "Excluir anotação" })).toBeVisible();

  await page.getByRole("button", { name: "Adicionar anotação" }).click();
  await expect(page.getByText("Escreva a anotação", { exact: true })).toBeVisible();

  await page.getByLabel("Anotação clínica").fill("Retorno em 30 dias para reavaliação.");
  await page.getByRole("button", { name: "Adicionar anotação" }).click();
  await expect(page.getByText("Anotação registrada.")).toBeVisible();
  await expect.soft(page.getByLabel("Anotação clínica")).toHaveValue("");

  await notes.nth(0).getByRole("button", { name: "Editar anotação" }).click();
  const editor = notes.nth(0).getByLabel("Anotação clínica");
  await expect(editor).toHaveValue(own.content);
  await editor.fill("Sensibilidade resolvida após a segunda sessão.");
  await notes.nth(0).getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Anotação atualizada.")).toBeVisible();

  await notes.nth(0).getByRole("button", { name: "Excluir anotação" }).click();
  const confirm = page.getByRole("dialog", { name: "Excluir anotação" });
  await confirm.getByRole("button", { name: "Excluir", exact: true }).click();
  await expect(page.getByText("Anotação excluída.")).toBeVisible();
  await expect.soft(confirm).toHaveCount(0);

  expect(writes).toEqual([
    { method: "POST", path: NOTES_PATH, body: { content: "Retorno em 30 dias para reavaliação." } },
    {
      method: "PUT",
      path: `${NOTES_PATH}/${own.id}`,
      body: { content: "Sensibilidade resolvida após a segunda sessão." },
    },
    { method: "DELETE", path: `${NOTES_PATH}/${own.id}`, body: null },
  ]);
});
