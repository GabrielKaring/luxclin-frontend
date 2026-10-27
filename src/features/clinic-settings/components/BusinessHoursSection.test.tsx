import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ClinicSettings } from "@/shared/types/clinic";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { BusinessHoursSection } from "./BusinessHoursSection";

jest.setTimeout(15000);

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const SETTINGS_PATH = "/api/proxy/api/v1/clinic/settings";

const MANAGE = ["settings.manage-clinic"];

function settings(overrides: Partial<ClinicSettings> = {}): ClinicSettings {
  return {
    id: "c1",
    timezone: "America/Manaus",
    uses_commission: false,
    business_hours: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      weekday,
      is_open: weekday === 1,
      opening_time: weekday === 1 ? "08:00" : null,
      closing_time: weekday === 1 ? "18:00" : null,
    })),
    ...overrides,
  };
}

function renderSection(permissions: string[], loaded: ClinicSettings = settings()) {
  mockFetch([
    { path: SETTINGS_PATH, body: { data: loaded } },
    { method: "PUT", path: SETTINGS_PATH, body: { data: loaded } },
  ]);
  return renderWithProviders(<BusinessHoursSection />, { permissions });
}

function putBodies(): Record<string, unknown>[] {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "PUT")
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
}

function mondayOf(body: Record<string, unknown>) {
  return (body.business_hours as { weekday: number }[]).find((day) => day.weekday === 1);
}

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

describe("BusinessHoursSection", () => {
  it("mostra o fuso e os horários carregados e os salva intactos sem que nada seja escolhido", async () => {
    const user = userEvent.setup();
    renderSection(MANAGE);

    const timezone = await screen.findByRole("combobox", { name: "Fuso horário" });
    await waitFor(() => expect(timezone).toHaveTextContent("Manaus (UTC-4)"));
    expect(screen.getByRole("combobox", { name: "Abertura de Segunda-feira" })).toHaveTextContent("08:00");
    expect(screen.getByRole("combobox", { name: "Fechamento de Segunda-feira" })).toHaveTextContent("18:00");

    await user.click(screen.getByRole("button", { name: "Salvar horários" }));

    await waitFor(() => expect(putBodies()).toHaveLength(1));
    expect(putBodies()[0].timezone).toBe("America/Manaus");
    expect(mondayOf(putBodies()[0])).toEqual({ weekday: 1, is_open: true, opening_time: "08:00", closing_time: "18:00" });
  });

  it("escolhe fuso e horário pelo teclado e salva o valor escolhido", async () => {
    const user = userEvent.setup();
    renderSection(MANAGE);

    const timezone = await screen.findByRole("combobox", { name: "Fuso horário" });
    await waitFor(() => expect(timezone).toHaveTextContent("Manaus (UTC-4)"));

    timezone.focus();
    await user.keyboard("{Enter}");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(timezone).toHaveTextContent("Cuiabá (UTC-4)");

    const closing = screen.getByRole("combobox", { name: "Fechamento de Segunda-feira" });
    closing.focus();
    await user.keyboard("{Enter}");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(closing).toHaveTextContent("18:30");

    await user.click(screen.getByRole("button", { name: "Salvar horários" }));

    await waitFor(() => expect(putBodies()).toHaveLength(1));
    expect(putBodies()[0].timezone).toBe("America/Cuiaba");
    expect(mondayOf(putBodies()[0])).toEqual({ weekday: 1, is_open: true, opening_time: "08:00", closing_time: "18:30" });
  });

  it("dia aberto sem horário mostra Selecione e o Salvar horários pede abertura e fechamento sem enviar", async () => {
    const user = userEvent.setup();
    renderSection(MANAGE);

    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Fuso horário" })).toHaveTextContent("Manaus (UTC-4)"),
    );
    await user.click(screen.getByRole("checkbox", { name: "Terça-feira" }));

    expect(screen.getByRole("combobox", { name: "Abertura de Terça-feira" })).toHaveTextContent("Selecione");
    expect(screen.getByRole("combobox", { name: "Fechamento de Terça-feira" })).toHaveTextContent("Selecione");

    await user.click(screen.getByRole("button", { name: "Salvar horários" }));

    expect(await screen.findByText("Informe o horário de abertura")).toBeInTheDocument();
    expect(screen.getByText("Informe o horário de fechamento")).toBeInTheDocument();
    expect(putBodies()).toEqual([]);
  });

  it("sem permissão de gerenciar mostra fuso e horários carregados, mas desabilitados", async () => {
    renderSection([]);

    const timezone = await screen.findByRole("combobox", { name: "Fuso horário" });
    await waitFor(() => expect(timezone).toHaveTextContent("Manaus (UTC-4)"));

    expect(timezone).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Abertura de Segunda-feira" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Fechamento de Segunda-feira" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Salvar horários" })).not.toBeInTheDocument();
  });
});
