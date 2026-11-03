import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import type { ClinicSettings } from "@/shared/types/clinic";
import { holdRequests, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { CommissionModeSection } from "./CommissionModeSection";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: jest.fn() }) }));

const SETTINGS_PATH = "/api/proxy/api/v1/clinic/settings";

const LOADED: ClinicSettings = {
  id: "c1",
  timezone: "America/Sao_Paulo",
  uses_commission: false,
  business_hours: [],
};

describe("CommissionModeSection", () => {
  it("enquanto a troca não responde, o confirmar do diálogo mostra Salvando… e fica desabilitado", async () => {
    mockFetch([{ path: SETTINGS_PATH, body: { data: LOADED } }]);
    holdRequests("PUT");
    const user = userEvent.setup();
    renderWithProviders(<CommissionModeSection />, { permissions: ["settings.manage-clinic"] });

    await user.click(await screen.findByRole("button", { name: "Ativar comissão" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Ativar comissão" }));

    expect(await within(dialog).findByRole("button", { name: "Salvando…" })).toBeDisabled();
  });

  it("sem conexão o aviso da troca diz que o servidor não respondeu, e o erro do servidor mantém a mensagem do salvamento", async () => {
    mockFetch([
      { path: SETTINGS_PATH, body: { data: LOADED } },
      { method: "PUT", path: SETTINGS_PATH, status: 500, body: { error: true, message: "Server Error" } },
    ]);
    const answered = globalThis.fetch;
    let offline = true;
    globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) =>
      offline && init?.method === "PUT" ? Promise.reject(new TypeError("Failed to fetch")) : answered(input, init),
    ) as typeof fetch;
    const user = userEvent.setup();
    renderWithProviders(<CommissionModeSection />, { permissions: ["settings.manage-clinic"] });

    async function confirmChange() {
      await user.click(await screen.findByRole("button", { name: "Ativar comissão" }));
      await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Ativar comissão" }));
    }

    await confirmChange();
    await waitFor(() =>
      expect(toast.error).toHaveBeenLastCalledWith("Não foi possível falar com o servidor. Verifique a conexão."),
    );

    offline = false;
    await confirmChange();
    await waitFor(() => expect(toast.error).toHaveBeenLastCalledWith("Não foi possível salvar o modelo de remuneração."));
  });
});
