import { focusManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import type { FinalizedCommission } from "@/shared/types/medicalRecord";
import { fakeResponse, mockFetch, type FetchCall } from "../../../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../../../tests/support/render";
import SessionPage from "./page";

const requireSession = jest.fn();
jest.mock("../../../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

const PROFESSIONAL = ["medical-records.view", "appointments.check-in", "appointments.view-own"];
const VIEWS_ALL = "appointments.view-all";
const VIEWS_DASHBOARD = "dashboard.view";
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

async function renderSession(permissions: string[], searchParams: { from?: string | string[] } = {}) {
  signedIn(permissions);
  const page = await SessionPage({ params: Promise.resolve({ id: "a1" }), searchParams: Promise.resolve(searchParams) });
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

  it.each([
    ["sem o painel da clínica, mesmo vendo a agenda da clínica", [...PROFESSIONAL, VIEWS_ALL], "Voltar para o Meu dia", "/dashboard"],
    ["com o painel da clínica", [...PROFESSIONAL, VIEWS_DASHBOARD], "Voltar para a Agenda", "/appointments"],
  ])(
    "no agendamento inexistente, para quem vê a própria agenda %s, mostra que o atendimento não foi encontrado com o link de volta",
    async (_who, permissions, label, href) => {
      mockFetch([{ path: APPOINTMENT_PATH, status: 404, body: { code: "NOT_FOUND", message: "Não encontrado." } }]);

      await renderSession(permissions);

      expect(await screen.findByText("Atendimento não encontrado")).toBeInTheDocument();
      expect(screen.getByText("Ele pode não existir ou ser de outra profissional.")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href);
    },
  );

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

describe("volta para a paciente", () => {
  it("no atendimento finalizado aberto pelo histórico da paciente leva à ficha dela", async () => {
    answerAppointment("completed");

    await renderSession(PROFESSIONAL, { from: "patient" });

    expect(await screen.findByRole("link", { name: "Voltar para a paciente" })).toHaveAttribute("href", "/patients/c1");
  });

  it.each([
    ["finalizado aberto sem o marcador do histórico", "completed", {}],
    ["finalizado aberto com outra origem", "completed", { from: "agenda" }],
    ["em andamento aberto pelo histórico da paciente", "in_progress", { from: "patient" }],
    ["finalizado aberto com a origem repetida no endereço", "completed", { from: ["patient", "x"] }],
  ])("no atendimento %s não oferece a volta para a paciente", async (_case, status, searchParams) => {
    answerAppointment(status);

    await renderSession(PROFESSIONAL, searchParams);

    expect(await screen.findByRole("region", { name: "Registro do atendimento" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Voltar para a paciente" })).not.toBeInTheDocument();
  });

  it("quando a atualização do atendimento finalizado falha, a volta para a paciente continua acima do aviso", async () => {
    let refreshFails = false;
    answerAppointment("completed");
    const answered = globalThis.fetch;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (refreshFails && new URL(String(input), "http://localhost").pathname === APPOINTMENT_PATH) {
        return fakeResponse(500, { message: "Erro interno." });
      }
      return answered(input, init);
    }) as typeof fetch;

    await renderSession(PROFESSIONAL, { from: "patient" });
    const back = await screen.findByRole("link", { name: "Voltar para a paciente" });

    refreshFails = true;
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    const warning = await screen.findByText("Não foi possível atualizar o atendimento.", undefined, { timeout: 4000 });
    focusManager.setFocused(undefined);

    expect(follows(back, warning)).toBe(true);
  });
});

const ALERTS_PATH = "/api/proxy/api/v1/clients/c1/alerts";
const TIMELINE_PATH = "/api/proxy/api/v1/clients/c1/timeline";

const ALLERGY = { id: "al1", type: "allergy", label: "Alergia", description: "Dipirona", created_at: "2026-09-01T10:00:00Z" };
const CAUTION = { id: "al2", type: "caution", label: "Cuidado", description: "Pele sensível ao sol", created_at: "2026-09-02T10:00:00Z" };

function timelineEntry(id: string, appointmentId: string, date: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    appointment_id: appointmentId,
    date,
    procedure_name: `Procedimento ${id}`,
    professional_name: "Bia",
    notes_summary: null,
    notes: null,
    skin_observations: [],
    applied_products: [],
    status: "finalized",
    photos: [],
    addenda: [],
    ...overrides,
  };
}

const OPEN_SESSION = timelineEntry("aberta", "a1", "2026-10-08T13:00:00.000000Z");

const PREVIOUS_SESSION = timelineEntry("anterior", "a0", "2026-10-01T13:00:00.000000Z", {
  procedure_name: "Peeling químico",
  professional_name: "Bia Costa",
  notes_summary: "Pele reagiu bem ao ácido, sem vermelhidão",
  notes: "Pele reagiu bem ao ácido, sem vermelhidão. Orientada a usar filtro solar.",
  applied_products: ["Ácido glicólico 10%"],
  photos: [
    { id: "f1", type: "before", url: "https://s3.test/f1.jpg", thumbnail_url: "https://s3.test/f1-t.jpg", created_at: "2026-10-01T13:05:00Z" },
    { id: "f2", type: "after", url: "https://s3.test/f2.jpg", thumbnail_url: "https://s3.test/f2-t.jpg", created_at: "2026-10-01T13:40:00Z" },
  ],
});

interface SessionApi {
  status: string;
  alerts?: () => { status: number; body: unknown };
  sessions?: () => ReturnType<typeof timelineEntry>[] | "falha";
}

function serveSession({ status, alerts = () => ({ status: 200, body: { data: [] } }), sessions = () => [] }: SessionApi) {
  const timelineRequests: URLSearchParams[] = [];
  const calls = answerAppointment(status);
  const answered = globalThis.fetch;
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    if (url.pathname === ALERTS_PATH) {
      const { status: code, body } = alerts();
      return fakeResponse(code, body);
    }
    if (url.pathname === TIMELINE_PATH) {
      timelineRequests.push(url.searchParams);
      const rows = sessions();
      if (rows === "falha") return fakeResponse(500, { message: "Erro interno." });
      const sorted = [...rows].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
      const perPage = Math.max(1, Math.min(Number(url.searchParams.get("per_page") ?? 15), 20));
      const page = Number(url.searchParams.get("page") ?? 1);
      return fakeResponse(200, {
        data: sorted.slice((page - 1) * perPage, page * perPage),
        meta: { current_page: page, last_page: Math.max(1, Math.ceil(sorted.length / perPage)), per_page: perPage, total: sorted.length },
      });
    }
    return answered(input, init);
  }) as typeof fetch;
  return { calls, timelineRequests };
}

function region(name: string) {
  return screen.getByRole("region", { name });
}

function follows(earlier: HTMLElement, later: HTMLElement) {
  return Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe("alertas e última sessão no atendimento", () => {
  it("em atendimento mostra, logo abaixo do cabeçalho e antes do registro, os alertas só leitura com a alergia destacada e a última sessão completa", async () => {
    serveSession({
      status: "in_progress",
      alerts: () => ({ status: 200, body: { data: [ALLERGY, CAUTION] } }),
      sessions: () => [OPEN_SESSION, PREVIOUS_SESSION],
    });

    await renderSession(PROFESSIONAL);

    const lastVisit = await screen.findByRole("region", { name: "Última sessão" });
    expect(await within(lastVisit).findByText("Peeling químico")).toBeInTheDocument();
    expect(within(lastVisit).getByText("01/10/2026")).toBeInTheDocument();
    expect(within(lastVisit).getByText("Bia Costa")).toBeInTheDocument();
    expect(within(lastVisit).getByText("Pele reagiu bem ao ácido, sem vermelhidão")).toBeInTheDocument();
    expect(within(lastVisit).getByText("Ácido glicólico 10%")).toBeInTheDocument();
    expect(within(lastVisit).getByRole("img", { name: "Foto antes 1" })).toHaveAttribute("src", "https://s3.test/f1-t.jpg");
    expect(within(lastVisit).getByRole("img", { name: "Foto depois 1" })).toHaveAttribute("src", "https://s3.test/f2-t.jpg");

    const alerts = region("Alertas e contraindicações");
    const [allergyRow, cautionRow] = within(alerts).getAllByRole("listitem");
    expect(allergyRow).toHaveTextContent("Alergia: Dipirona");
    expect(allergyRow).toHaveClass("bg-warning-bg");
    expect(cautionRow).toHaveTextContent("Cuidado: Pele sensível ao sol");
    expect(cautionRow).not.toHaveClass("bg-warning-bg");
    expect(within(alerts).queryAllByRole("button")).toEqual([]);

    const header = screen.getByRole("heading", { name: "Marina Souza" }).closest("header") as HTMLElement;
    const record = region("Registro do atendimento");
    expect(follows(header, alerts)).toBe(true);
    expect(follows(alerts, lastVisit)).toBe(true);
    expect(follows(lastVisit, record)).toBe(true);
  });

  it("sem alertas e com só a sessão aberta na linha do tempo avisa nos dois espaços", async () => {
    serveSession({
      status: "in_progress",
      sessions: () => [OPEN_SESSION],
    });

    await renderSession(PROFESSIONAL);

    expect(await screen.findByText("Primeira sessão desta paciente")).toBeInTheDocument();
    expect(within(region("Alertas e contraindicações")).getByText("Sem alertas registrados")).toBeInTheDocument();
  });

  it("no atendimento finalizado revisitado ignora as sessões posteriores e busca a anterior nas páginas seguintes", async () => {
    const later = ["2026-10-15", "2026-10-22", "2026-10-29", "2026-11-05", "2026-11-12"].map((day, index) =>
      timelineEntry(`posterior-${index}`, `ap${index}`, `${day}T13:00:00.000000Z`),
    );
    const { timelineRequests } = serveSession({
      status: "completed",
      sessions: () => [...later, OPEN_SESSION, PREVIOUS_SESSION],
    });

    await renderSession(PROFESSIONAL);

    const lastVisit = await screen.findByRole("region", { name: "Última sessão" });
    expect(await within(lastVisit).findByText("Peeling químico")).toBeInTheDocument();
    expect(within(lastVisit).queryByText(/Procedimento posterior/)).not.toBeInTheDocument();
    expect(
      timelineRequests.filter((params) => !params.has("appointment_id")).map((params) => params.get("page")),
    ).toEqual(["1", "2"]);
  });

  it("quando os alertas falham oferece nova tentativa que os carrega", async () => {
    let alertsFail = true;
    serveSession({
      status: "in_progress",
      alerts: () => (alertsFail ? { status: 500, body: { message: "Erro interno." } } : { status: 200, body: { data: [ALLERGY] } }),
    });

    await renderSession(PROFESSIONAL);

    const alerts = await screen.findByRole("region", { name: "Alertas e contraindicações" });
    expect(await within(alerts).findByText("Não foi possível carregar os alertas")).toBeInTheDocument();

    alertsFail = false;
    await userEvent.click(within(alerts).getByRole("button", { name: "Tentar novamente" }));

    expect(await within(alerts).findByText("Dipirona")).toBeInTheDocument();
  });

  it("quando a última sessão falha avisa com nova tentativa sem derrubar os alertas nem o registro", async () => {
    let timelineFails = true;
    serveSession({
      status: "in_progress",
      alerts: () => ({ status: 200, body: { data: [ALLERGY] } }),
      sessions: () => (timelineFails ? "falha" : [OPEN_SESSION, PREVIOUS_SESSION]),
    });

    await renderSession(PROFESSIONAL);

    const lastVisit = await screen.findByRole("region", { name: "Última sessão" });
    expect(
      await within(lastVisit).findByText("Não foi possível carregar a última sessão", undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(within(region("Alertas e contraindicações")).getByText("Dipirona")).toBeInTheDocument();
    expect(region("Registro do atendimento")).toBeInTheDocument();

    timelineFails = false;
    await userEvent.click(within(lastVisit).getByRole("button", { name: "Tentar novamente" }));

    expect(await within(lastVisit).findByText("Peeling químico")).toBeInTheDocument();
  });
});

const WRITER = [...PROFESSIONAL, "medical-records.create", "medical-records.update"];

const FINALIZED_PHOTO = {
  id: "f9",
  type: "before",
  url: "https://s3.test/f9.jpg",
  thumbnail_url: "https://s3.test/f9-t.jpg",
  created_at: "2026-10-08T13:05:00Z",
};

const COMMISSION_WITH_AMOUNT: FinalizedCommission = { professional: { id: "p1", name: "Ana Souza" }, amount: "150.00" };
const COMMISSION_TO_ANA: FinalizedCommission = { professional: { id: "p1", name: "Ana Souza" }, amount: null };

function serveFinalizableSession(commission: FinalizedCommission | null) {
  const state = { finalized: false };
  const { calls } = serveSession({
    status: "in_progress",
    sessions: () => [
      timelineEntry("aberta", "a1", OPEN_SESSION.date, {
        status: state.finalized ? "finalized" : "draft",
        notes: "Pele oleosa na zona T",
      }),
    ],
  });
  const answered = globalThis.fetch;
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    const method = (init?.method ?? "GET").toUpperCase();
    if (method === "POST" && url.pathname === "/api/proxy/api/v1/records/aberta/finalize") {
      state.finalized = true;
      return fakeResponse(200, {
        data: { ...OPEN_SESSION, status: "finalized", notes: "Pele oleosa na zona T", photos: [FINALIZED_PHOTO], commission },
      });
    }
    if (method === "GET" && url.pathname === APPOINTMENT_PATH) {
      calls.push({ method, url: url.pathname });
      return fakeResponse(200, apiAppointment(state.finalized ? "completed" : "in_progress"));
    }
    if (url.pathname === "/api/proxy/api/v1/clinical/applied-products") return fakeResponse(200, { data: [] });
    return answered(input, init);
  }) as typeof fetch;
  return { calls };
}

async function finalizeSession() {
  await userEvent.click(await screen.findByRole("button", { name: "Finalizar atendimento" }));
  const dialog = await screen.findByRole("dialog", { name: "Finalizar atendimento" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Finalizar atendimento" }));
}

describe("resumo do atendimento finalizado", () => {
  it("troca a tela pelo resumo com procedimento, miniaturas, o valor da comissão e a quem foi lançada e, para quem vê o painel da clínica, a próxima paciente na Agenda, e continua nele quando o atendimento é recarregado concluído", async () => {
    const { calls } = serveFinalizableSession(COMMISSION_WITH_AMOUNT);
    await renderSession([...WRITER, VIEWS_DASHBOARD]);

    await finalizeSession();

    const summary = await screen.findByRole("region", { name: "Atendimento finalizado" });
    expect(within(summary).getByText("Limpeza de pele")).toBeInTheDocument();
    expect(within(summary).getByRole("img", { name: "Foto antes 1" })).toHaveAttribute("src", "https://s3.test/f9-t.jpg");
    expect(within(summary).getByText(/Comissão/)).toHaveTextContent("Comissão de R$ 150,00 lançada para Ana Souza");
    expect(within(summary).getByRole("link", { name: "Próxima paciente" })).toHaveAttribute(
      "href",
      "/appointments?date=2026-10-08&appointment=a1",
    );

    await waitFor(() => expect(calls.filter(({ url }) => url === APPOINTMENT_PATH).length).toBeGreaterThan(1));
    expect(screen.getByRole("region", { name: "Atendimento finalizado" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Registro do atendimento" })).not.toBeInTheDocument();
  });

  it.each([
    ["sem valor", null],
    ["com valor fora do formato decimal", "abc"],
  ])("com a comissão lançada %s o resumo diz só a quem ela foi lançada", async (_, amount) => {
    serveFinalizableSession({ ...COMMISSION_TO_ANA, amount });
    await renderSession(WRITER);

    await finalizeSession();

    const summary = await screen.findByRole("region", { name: "Atendimento finalizado" });
    expect(within(summary).getByText(/Comissão/)).toHaveTextContent("Comissão lançada para Ana Souza");
    expect(within(summary).queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it("sem comissão lançada o resumo não fala de comissão e, para quem só vê a própria agenda, a próxima paciente leva ao Meu dia", async () => {
    serveFinalizableSession(null);
    await renderSession(WRITER);

    await finalizeSession();

    const summary = await screen.findByRole("region", { name: "Atendimento finalizado" });
    expect(within(summary).queryByText(/Comissão/)).not.toBeInTheDocument();
    expect(within(summary).getByRole("link", { name: "Próxima paciente" })).toHaveAttribute("href", "/dashboard");
  });

  it("quando a atualização logo depois de finalizar falha, o resumo aparece com o aviso de atualização acima dele", async () => {
    serveFinalizableSession(null);
    let refreshFails = false;
    const answered = globalThis.fetch;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (refreshFails && new URL(String(input), "http://localhost").pathname === APPOINTMENT_PATH) {
        return fakeResponse(500, { message: "Erro interno." });
      }
      return answered(input, init);
    }) as typeof fetch;
    await renderSession(WRITER);
    await screen.findByRole("region", { name: "Registro do atendimento" });

    refreshFails = true;
    await finalizeSession();

    const summary = await screen.findByRole("region", { name: "Atendimento finalizado" });
    const warning = await screen.findByText("Não foi possível atualizar o atendimento.", undefined, { timeout: 4000 });
    expect(follows(warning, summary)).toBe(true);
  });
});
