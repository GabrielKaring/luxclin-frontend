import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ClinicSettings } from "@/shared/types/clinic";
import { holdRequests, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClinicProfileSection } from "./ClinicProfileSection";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const SETTINGS_PATH = "/api/proxy/api/v1/clinic/settings";

const LOADED: ClinicSettings = {
  id: "c1",
  name: "Clínica Bela",
  timezone: "America/Sao_Paulo",
  uses_commission: false,
  business_hours: [],
};

function putBodies(): Record<string, unknown>[] {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "PUT")
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
}

describe("ClinicProfileSection", () => {
  it("põe o Salvar alterações depois do último campo e salva o que foi digitado", async () => {
    mockFetch([
      { path: SETTINGS_PATH, body: { data: LOADED } },
      { method: "PUT", path: SETTINGS_PATH, body: { data: { ...LOADED, name: "Clínica Bela Vista" } } },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<ClinicProfileSection />, { permissions: ["settings.manage-clinic"] });

    const name = await screen.findByLabelText("Nome fantasia *");
    const save = screen.getByRole("button", { name: "Salvar alterações" });

    expect(screen.getByLabelText("UF").compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.clear(name);
    await user.type(name, "Clínica Bela Vista");
    await user.click(save);

    await waitFor(() => expect(putBodies()).toHaveLength(1));
    expect(putBodies()[0]).toEqual(expect.objectContaining({ name: "Clínica Bela Vista", timezone: "America/Sao_Paulo" }));
  });

  it("enquanto o envio não responde, o botão mostra Salvando… e fica desabilitado", async () => {
    mockFetch([{ path: SETTINGS_PATH, body: { data: LOADED } }]);
    holdRequests("PUT");
    const user = userEvent.setup();
    renderWithProviders(<ClinicProfileSection />, { permissions: ["settings.manage-clinic"] });

    await screen.findByLabelText("Nome fantasia *");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByRole("button", { name: "Salvando…" })).toBeDisabled();
  });
});
