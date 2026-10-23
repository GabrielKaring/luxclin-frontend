import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
});
