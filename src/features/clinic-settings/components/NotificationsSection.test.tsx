import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import type { ClinicNotifications, ClinicSettings } from "@/shared/types/clinic";
import { holdRequests, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { NotificationsSection } from "./NotificationsSection";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const SETTINGS_PATH = "/api/proxy/api/v1/clinic/settings";
const MANAGE = ["settings.manage-clinic"];
const REMINDER = "Lembrete na véspera";
const CONFIRMATION = "Botão Confirmar presença";

function settings(notifications: ClinicNotifications): ClinicSettings {
  return {
    id: "c1",
    timezone: "America/Sao_Paulo",
    uses_commission: true,
    business_hours: [{ weekday: 1, is_open: true, opening_time: "08:00", closing_time: "18:00" }],
    notifications,
  };
}

const ALL_ON = settings({ appointment_reminder: true, appointment_confirmation: true, schedule_review: false });

function putBodies() {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([, init]: [string, RequestInit | undefined]) => init?.method === "PUT")
    .map(([, init]: [string, RequestInit]) => JSON.parse(String(init.body)));
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("Lembretes por e-mail em Configurações", () => {
  it("mostra os valores do GET e, ao desligar a confirmação, salva com as três chaves de notifications e os campos que o PUT exige", async () => {
    const saved = { ...ALL_ON, notifications: { ...ALL_ON.notifications!, appointment_confirmation: false } };
    mockFetch([
      { method: "GET", path: SETTINGS_PATH, body: { data: ALL_ON } },
      { method: "PUT", path: SETTINGS_PATH, body: { data: saved } },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<NotificationsSection />, { permissions: MANAGE });

    expect(await screen.findByRole("switch", { name: REMINDER })).toBeChecked();
    await user.click(screen.getByRole("switch", { name: CONFIRMATION }));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(putBodies()).toEqual([
      {
        timezone: "America/Sao_Paulo",
        business_hours: ALL_ON.business_hours,
        uses_commission: true,
        notifications: { appointment_reminder: true, appointment_confirmation: false, schedule_review: false },
      },
    ]);
    expect(screen.getByRole("switch", { name: CONFIRMATION })).not.toBeChecked();
  });

  it("enquanto o PUT não responde, os dois interruptores ficam travados", async () => {
    mockFetch([{ method: "GET", path: SETTINGS_PATH, body: { data: ALL_ON } }]);
    holdRequests("PUT");
    const user = userEvent.setup();
    renderWithProviders(<NotificationsSection />, { permissions: MANAGE });

    await user.click(await screen.findByRole("switch", { name: REMINDER }));

    expect(screen.getByRole("switch", { name: REMINDER })).toBeDisabled();
    expect(screen.getByRole("switch", { name: CONFIRMATION })).toBeDisabled();
  });

  it("com erro no PUT, mostra o toast de erro e o interruptor volta ao valor salvo", async () => {
    mockFetch([
      { method: "GET", path: SETTINGS_PATH, body: { data: ALL_ON } },
      { method: "PUT", path: SETTINGS_PATH, status: 422, body: { code: "VALIDATION_ERROR", message: "Dados inválidos." } },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<NotificationsSection />, { permissions: MANAGE });

    await user.click(await screen.findByRole("switch", { name: REMINDER }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("switch", { name: REMINDER })).toBeChecked();
  });

  it("com o GET falhando, mostra o aviso de carregamento com Tentar de novo, sem interruptores", async () => {
    mockFetch([{ method: "GET", path: SETTINGS_PATH, status: 500, body: { message: "Erro" } }]);

    renderWithProviders(<NotificationsSection />, { permissions: MANAGE });

    expect(
      await screen.findByText("Não foi possível carregar os lembretes por e-mail", {}, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("com o GET sem notifications, mostra os dois interruptores desligados e travados, sem o aviso de falha e sem a dica de depender do lembrete", async () => {
    const withoutNotifications = { ...ALL_ON, notifications: undefined };
    mockFetch([{ method: "GET", path: SETTINGS_PATH, body: { data: withoutNotifications } }]);

    renderWithProviders(<NotificationsSection />, { permissions: MANAGE });

    const reminder = await screen.findByRole("switch", { name: REMINDER });
    const confirmation = screen.getByRole("switch", { name: CONFIRMATION });
    expect(reminder).not.toBeChecked();
    expect(reminder).toBeDisabled();
    expect(confirmation).not.toBeChecked();
    expect(confirmation).toBeDisabled();
    expect(screen.queryByText("Não foi possível carregar os lembretes por e-mail")).not.toBeInTheDocument();
    expect(screen.queryByText("Só vale com o lembrete ligado")).not.toBeInTheDocument();
  });

  it("sem permissão de gerenciar a clínica, os dois interruptores aparecem só para leitura", async () => {
    mockFetch([{ method: "GET", path: SETTINGS_PATH, body: { data: ALL_ON } }]);

    renderWithProviders(<NotificationsSection />, { permissions: ["settings.view-clinic"] });

    expect(await screen.findByRole("switch", { name: REMINDER })).toBeDisabled();
    expect(screen.getByRole("switch", { name: CONFIRMATION })).toBeDisabled();
    expect(screen.getByRole("switch", { name: CONFIRMATION })).toBeChecked();
  });

  it("com o lembrete desligado, a confirmação fica desabilitada mantendo o valor salvo, com a dica de que depende do lembrete", async () => {
    const reminderOff = settings({ appointment_reminder: false, appointment_confirmation: true, schedule_review: true });
    mockFetch([{ method: "GET", path: SETTINGS_PATH, body: { data: reminderOff } }]);

    renderWithProviders(<NotificationsSection />, { permissions: MANAGE });

    const confirmation = await screen.findByRole("switch", { name: CONFIRMATION });
    expect(confirmation).toBeDisabled();
    expect(confirmation).toBeChecked();
    expect(confirmation).toHaveAccessibleDescription("Só vale com o lembrete ligado");
    expect(screen.getByRole("switch", { name: REMINDER })).toBeEnabled();
  });
});
