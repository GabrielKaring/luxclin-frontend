import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { PreferencesStep } from "./PreferencesStep";

const refresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: jest.fn(), replace: jest.fn() }),
}));

const SAVE_PREFERENCES = "/api/proxy/api/v1/onboarding/preferences";

async function chooseTime(user: ReturnType<typeof userEvent.setup>, label: string, time: string) {
  await user.click(screen.getByRole("combobox", { name: label }));
  await user.click(within(await screen.findByRole("listbox")).getByRole("option", { name: time }));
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

beforeEach(() => {
  refresh.mockReset();
});

describe("passo de preferências", () => {
  it("enviado sem horários leva o foco à abertura e marca os dois horários como inválidos, descritos pelo próprio erro", async () => {
    const calls = mockFetch([{ method: "POST", path: SAVE_PREFERENCES, body: {} }]);
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<PreferencesStep />);

    await user.click(screen.getByRole("button", { name: "Concluir cadastro" }));

    const opening = screen.getByRole("combobox", { name: "Abre às" });
    const closing = screen.getByRole("combobox", { name: "Fecha às" });
    await waitFor(() => expect(opening).toHaveFocus());
    expect(opening).toHaveAttribute("aria-invalid", "true");
    expect(opening).toHaveAccessibleDescription("Selecione o horário de abertura");
    expect(closing).toHaveAttribute("aria-invalid", "true");
    expect(closing).toHaveAccessibleDescription("Selecione o horário de fechamento");
    expect(calls).toEqual([]);
  });

  it("fechamento antes da abertura leva o foco ao fechamento e não envia", async () => {
    const calls = mockFetch([{ method: "POST", path: SAVE_PREFERENCES, body: {} }]);
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<PreferencesStep />);

    await chooseTime(user, "Abre às", "18:00");
    await chooseTime(user, "Fecha às", "08:00");
    await user.click(screen.getByRole("button", { name: "Concluir cadastro" }));

    const closing = screen.getByRole("combobox", { name: "Fecha às" });
    await waitFor(() => expect(closing).toHaveFocus());
    expect(closing).toHaveAccessibleDescription(
      "O horário de abertura deve ser anterior ao de fechamento",
    );
    expect(calls).toEqual([]);
  });

  it("erro do servidor anuncia como alerta o texto genérico, sem a mensagem dele", async () => {
    mockFetch([
      {
        method: "POST",
        path: SAVE_PREFERENCES,
        status: 500,
        body: { code: "INTERNAL_ERROR", message: "Erro interno no servidor." },
      },
    ]);
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<PreferencesStep />);

    await chooseTime(user, "Abre às", "08:00");
    await chooseTime(user, "Fecha às", "18:00");
    await user.click(screen.getByRole("button", { name: "Concluir cadastro" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Não foi possível salvar. Tente de novo.");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("sem rede anuncia como alerta que não foi possível falar com o servidor", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    const user = userEvent.setup({ delay: null });
    renderWithProviders(<PreferencesStep />);

    await chooseTime(user, "Abre às", "08:00");
    await chooseTime(user, "Fecha às", "18:00");
    await user.click(screen.getByRole("button", { name: "Concluir cadastro" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível falar com o servidor. Verifique a conexão.",
    );
    expect(refresh).not.toHaveBeenCalled();
  });

  it("empilha abertura e fechamento numa coluna no celular e os põe lado a lado a partir de sm", () => {
    renderWithProviders(<PreferencesStep />);

    const hours = screen.getByRole("combobox", { name: "Abre às" }).closest(".grid");
    expect(hours).toHaveClass("grid-cols-1", "sm:grid-cols-2");
    expect(hours).toContainElement(screen.getByRole("combobox", { name: "Fecha às" }));
  });
});
