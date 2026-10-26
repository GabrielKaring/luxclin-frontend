import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import { fakeResponse, mockFetch, type FetchCall } from "../../../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../../../tests/support/render";
import SessionPage from "./page";

const requireSession = jest.fn();
jest.mock("../../../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

const PROFESSIONAL = ["medical-records.view", "appointments.check-in", "appointments.view-own"];
const APPOINTMENT_PATH = "/api/proxy/api/v1/appointments/a1";

function apiAppointment(status: string) {
  return {
    data: {
      id: "a1",
      status,
      starts_at: "2026-10-08T13:00:00Z",
      ends_at: "2026-10-08T13:30:00Z",
      notes: null,
      review_reason: null,
      client_id: "c1",
      professional_id: "p1",
      procedure_id: "pr1",
      room_id: "r1",
      equipment_ids: [],
      client: { id: "c1", name: "Marina Souza" },
      professional: { id: "p1", name: "Ana" },
      procedure: { id: "pr1", name: "Limpeza de pele", duration_minutes: 30 },
      room: { id: "r1", name: "Sala 2" },
      created_at: "2026-10-01T10:00:00Z",
    },
  };
}

function signedIn(permissions: string[]) {
  const user: CurrentUser = {
    id: "u1",
    name: "Ana",
    email: "ana@clinica.com",
    roles: ["professional"],
    permissions,
    usesCommission: false,
    onboardingCompleted: true,
    onboardingStep: "completed",
    clinicDocument: null,
    clinicTimezone: "America/Sao_Paulo",
    setupTourCompletedAt: null,
    access: null,
    plan: null,
    billing: null,
  };
  requireSession.mockResolvedValue({ status: "ok", user });
}

async function renderSession(permissions: string[]) {
  signedIn(permissions);
  const page = await SessionPage({ params: Promise.resolve({ id: "a1" }) });
  return renderWithProviders(page, { permissions, timezone: "America/Sao_Paulo" });
}

function answerAppointment(status: string): FetchCall[] {
  return mockFetch([{ path: APPOINTMENT_PATH, body: apiAppointment(status) }]);
}

beforeEach(() => requireSession.mockReset());

describe("acesso à tela de atendimento", () => {
  it("sem permissão de ver prontuário mostra acesso negado sem fazer nenhuma chamada à API", async () => {
    const calls = answerAppointment("in_progress");

    await renderSession(["appointments.view", "appointments.check-in"]);

    expect(screen.getByText("Sem permissão de acesso")).toBeInTheDocument();
    expect(screen.queryByText("Marina Souza")).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("mostra acesso negado quando a API recusa o agendamento com 403", async () => {
    mockFetch([{ path: APPOINTMENT_PATH, status: 403, body: { code: "FORBIDDEN", message: "Proibido." } }]);

    await renderSession(PROFESSIONAL);

    expect(await screen.findByText("Sem permissão de acesso")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Seu perfil não tem acesso aos agendamentos da clínica. Fale com um administrador da clínica se precisar dele.",
      ),
    ).toBeInTheDocument();
  });

  it("no agendamento inexistente mostra que o atendimento não foi encontrado com link para a Agenda", async () => {
    mockFetch([{ path: APPOINTMENT_PATH, status: 404, body: { code: "NOT_FOUND", message: "Não encontrado." } }]);

    await renderSession(PROFESSIONAL);

    expect(await screen.findByText("Atendimento não encontrado")).toBeInTheDocument();
    expect(screen.getByText("Ele pode não existir ou ser de outra profissional.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voltar para a Agenda" })).toHaveAttribute("href", "/appointments");
  });

  it("na falha do servidor oferece nova tentativa que carrega o atendimento", async () => {
    mockFetch([{ path: APPOINTMENT_PATH, status: 500, body: { message: "Erro interno." } }]);
    await renderSession(PROFESSIONAL);

    const retry = await screen.findByRole("button", { name: "Tentar novamente" }, { timeout: 4000 });
    expect(screen.getByText("Não foi possível carregar o atendimento")).toBeInTheDocument();

    answerAppointment("in_progress");
    await userEvent.click(retry);

    expect(await screen.findByRole("heading", { name: "Marina Souza" })).toBeInTheDocument();
  });
});

describe("cabeçalho do atendimento", () => {
  it("sem permissão de check-in mostra paciente, procedimento, sala, horário no fuso da clínica e status, sem o botão de iniciar", async () => {
    answerAppointment("pending");

    await renderSession(["medical-records.view", "appointments.view-own"]);

    const header = (await screen.findByRole("heading", { name: "Marina Souza" })).closest("header") as HTMLElement;
    expect(within(header).getByText("Limpeza de pele")).toBeInTheDocument();
    expect(within(header).getByText("Sala 2")).toBeInTheDocument();
    expect(within(header).getByText(/10:00.*10:30/)).toBeInTheDocument();
    expect(within(header).getByText("Pendente")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Iniciar atendimento/ })).not.toBeInTheDocument();
  });
});

describe("início do atendimento", () => {
  it.each(["pending", "confirmed"])(
    "no agendamento %s faz o check-in e passa ao registro sem recarregar, com o botão travado até a tela atualizar",
    async (status) => {
      let checkedIn = false;
      let refetchRequested = false;
      let releaseRefetch: () => void = () => {};
      const refetchGate = new Promise<void>((resolve) => {
        releaseRefetch = resolve;
      });
      const calls = mockFetch([
        {
          method: "PATCH",
          path: `${APPOINTMENT_PATH}/check-in`,
          body: () => {
            checkedIn = true;
            return apiAppointment("in_progress");
          },
        },
        { path: APPOINTMENT_PATH, body: () => apiAppointment(checkedIn ? "in_progress" : status) },
      ]);
      const answered = globalThis.fetch;
      globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (checkedIn && (init?.method ?? "GET") === "GET") {
          refetchRequested = true;
          await refetchGate;
        }
        return answered(input, init);
      }) as typeof fetch;

      await renderSession(PROFESSIONAL);
      await userEvent.click(await screen.findByRole("button", { name: "Iniciar atendimento" }));

      await waitFor(() => expect(refetchRequested).toBe(true));
      expect(screen.getByRole("button", { name: /Iniciando atendimento/ })).toBeDisabled();
      expect(screen.queryByRole("region", { name: "Registro do atendimento" })).not.toBeInTheDocument();

      releaseRefetch();

      expect(await screen.findByRole("region", { name: "Registro do atendimento" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Iniciar atendimento|Iniciando atendimento/ })).not.toBeInTheDocument();
      expect(calls.filter((call) => call.method === "PATCH")).toEqual([
        { method: "PATCH", url: `${APPOINTMENT_PATH}/check-in` },
      ]);
    },
  );
  it("quando a busca depois do check-in falha avisa, mantém o botão travado e a nova tentativa abre o registro", async () => {
    let checkedIn = false;
    let refetchFails = true;
    mockFetch([
      {
        method: "PATCH",
        path: `${APPOINTMENT_PATH}/check-in`,
        body: () => {
          checkedIn = true;
          return apiAppointment("in_progress");
        },
      },
      { path: APPOINTMENT_PATH, body: () => apiAppointment(checkedIn ? "in_progress" : "pending") },
    ]);
    const answered = globalThis.fetch;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (checkedIn && refetchFails && (init?.method ?? "GET") === "GET") {
        return fakeResponse(500, { message: "Erro interno." });
      }
      return answered(input, init);
    }) as typeof fetch;

    await renderSession(PROFESSIONAL);
    await userEvent.click(await screen.findByRole("button", { name: "Iniciar atendimento" }));

    expect(
      await screen.findByText("Não foi possível atualizar o atendimento.", undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Iniciando atendimento/ })).toBeDisabled();
    expect(screen.queryByRole("region", { name: "Registro do atendimento" })).not.toBeInTheDocument();

    refetchFails = false;
    await userEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByRole("region", { name: "Registro do atendimento" })).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível atualizar o atendimento.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Iniciar atendimento|Iniciando atendimento/ })).not.toBeInTheDocument();
  });
});

describe("estados do atendimento pelo status", () => {
  it.each(["cancelled", "no_show"])(
    "no agendamento %s informa que não houve atendimento, volta para a Agenda no dia dele e não oferece nada editável",
    async (status) => {
      answerAppointment(status);

      await renderSession(PROFESSIONAL);

      expect(await screen.findByText("Este agendamento não teve atendimento.")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Voltar para a Agenda" })).toHaveAttribute(
        "href",
        "/appointments?date=2026-10-08&appointment=a1",
      );
      expect(screen.queryAllByRole("button")).toEqual([]);
      expect(screen.queryAllByRole("textbox")).toEqual([]);
      expect(screen.queryByRole("region", { name: "Registro do atendimento" })).not.toBeInTheDocument();
    },
  );

  it.each(["in_progress", "completed"])(
    "no agendamento %s abre o espaço do registro sem o botão de iniciar",
    async (status) => {
      answerAppointment(status);

      await renderSession(PROFESSIONAL);

      expect(await screen.findByRole("region", { name: "Registro do atendimento" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Iniciar atendimento" })).not.toBeInTheDocument();
      expect(screen.queryByText("Este agendamento não teve atendimento.")).not.toBeInTheDocument();
    },
  );
});
