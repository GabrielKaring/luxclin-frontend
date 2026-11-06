import type { FakeRoute, FetchCall } from "../../../../tests/support/fetch";

jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

const PERMISSIONS = ["patients.view", "dashboard.view"];
const WITH_CLINIC = ["settings.view-clinic", ...PERMISSIONS];
const COMPLETED_AT = "2026-10-08T14:03:12.000000Z";
const COMPLETE_PATH = "/api/v1/me/setup-tour/complete";

const FINISHED_GUIDE: FakeRoute = {
  path: "/api/v1/clinic/setup-guide",
  body: { data: { completed_at: COMPLETED_AT, steps: [] } },
};
const PENDING_GUIDE: FakeRoute = {
  path: "/api/v1/clinic/setup-guide",
  body: { data: { completed_at: null, steps: [] } },
};
const COMPLETE_OK: FakeRoute = {
  method: "POST",
  path: COMPLETE_PATH,
  body: { data: { setup_tour_completed_at: COMPLETED_AT } },
};
const COMPLETE_THROTTLED: FakeRoute = {
  method: "POST",
  path: COMPLETE_PATH,
  status: 429,
  body: { error: true, code: "TOO_MANY_REQUESTS", message: "Muitas tentativas. Aguarde alguns instantes e tente de novo." },
};

type Rtl = typeof import("@testing-library/react");

let rtl: Rtl;
let mount: (tourCompletedAt: string | null, permissions?: string[]) => ReturnType<Rtl["render"]>;
let calls: FetchCall[];

async function load(routes: FakeRoute[]) {
  const support = await import("../../../../tests/support/fetch");
  calls = support.mockFetch([...routes, FINISHED_GUIDE]);
}

async function holdGuide() {
  const support = await import("../../../../tests/support/fetch");
  support.holdRequests("GET");
}

function guideCalls() {
  return calls.filter((call) => call.url.includes("/api/v1/clinic/setup-guide"));
}

function helpButton() {
  return document.querySelector<HTMLElement>('button[data-tour="help"]');
}

function completeCalls() {
  return calls.filter((call) => call.url.includes(COMPLETE_PATH));
}

function popoverTitle() {
  return document.querySelector(".driver-popover-title")?.textContent;
}

function tourClosed() {
  return document.querySelector(".driver-popover") === null && document.querySelector(".driver-overlay") === null;
}

function button(name: string) {
  return rtl.screen.getByRole("button", { name });
}

async function waitForStep(title: string) {
  await rtl.waitFor(() => expect(popoverTitle()).toBe(title));
}

async function afterAutoStartWindow() {
  await rtl.act(() => new Promise((resolve) => setTimeout(resolve, 50)));
}

async function finishTour() {
  await waitForStep("Configurações");
  rtl.fireEvent.click(button("Prosseguir"));
  await waitForStep("Pacientes");
  rtl.fireEvent.click(button("Prosseguir"));
  await waitForStep("Dashboard");
  rtl.fireEvent.click(button("Prosseguir"));
  await waitForStep("Ajuda");
  rtl.fireEvent.click(button("Concluir"));
  await rtl.waitFor(() => expect(tourClosed()).toBe(true));
}

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(async () => {
  jest.resetModules();
  process.env.RTL_SKIP_AUTO_CLEANUP = "true";
  rtl = await import("@testing-library/react");
  const { renderWithProviders } = await import("../../../../tests/support/render");
  const { AppLayout } = await import("@/shared/ui");
  const { SetupTourButton } = await import("./SetupTourButton");
  const { SetupTourProvider, useSetupTourLauncher } = await import("./SetupTourProvider");
  function PageTourLauncher() {
    const { start } = useSetupTourLauncher();
    return (
      <button type="button" onClick={start}>
        Abrir o tour pela página
      </button>
    );
  }
  mount = (tourCompletedAt, permissions = PERMISSIONS) =>
    renderWithProviders(
      <SetupTourProvider permissions={permissions} tourCompletedAt={tourCompletedAt}>
        <AppLayout permissions={permissions} help={<SetupTourButton />}>
          <PageTourLauncher />
        </AppLayout>
      </SetupTourProvider>,
    );
});

afterEach(() => {
  rtl.cleanup();
  document.body.innerHTML = "";
});

describe("SetupTourButton, abertura automática e conclusão do tour", () => {
  it("abre sozinho no primeiro passo do papel quando o usuário não concluiu o tour, e remontagens imediatas na mesma sessão não reabrem", async () => {
    await load([COMPLETE_OK]);
    const first = mount(null);
    await waitForStep("Configurações");

    first.unmount();
    document.body.innerHTML = "";
    const second = mount(null);
    await afterAutoStartWindow();
    expect(tourClosed()).toBe(true);

    second.unmount();
    document.body.innerHTML = "";
    mount(null);
    await afterAutoStartWindow();
    expect(tourClosed()).toBe(true);
  });

  it("abre sozinho de novo numa nova sessão na mesma aba, mesmo que a sessão anterior tenha fechado o tour no X", async () => {
    await load([COMPLETE_OK]);
    const previous = mount(null);
    await waitForStep("Configurações");
    rtl.fireEvent.click(button("Fechar"));
    await rtl.waitFor(() => expect(tourClosed()).toBe(true));

    previous.unmount();
    document.body.innerHTML = "";
    await afterAutoStartWindow();
    mount(null);

    await waitForStep("Configurações");
    expect(completeCalls()).toEqual([]);
  });

  it("não abre sozinho para quem já concluiu o tour, e concluir o tour aberto pela página não grava de novo", async () => {
    await load([COMPLETE_OK]);
    mount(COMPLETED_AT);

    await afterAutoStartWindow();
    expect(tourClosed()).toBe(true);

    rtl.fireEvent.click(button("Abrir o tour pela página"));
    await finishTour();
    expect(completeCalls()).toEqual([]);
  });

  it("concluir no último passo grava a conclusão uma única vez, tira o botão do topo sem reabrir sozinho, e concluir de novo pela página não grava", async () => {
    await load([COMPLETE_OK]);
    mount(null);

    await finishTour();
    await rtl.waitFor(() => expect(completeCalls()).toEqual([{ method: "POST", url: expect.stringContaining(COMPLETE_PATH) }]));
    await rtl.waitFor(() => expect(helpButton()).toBeNull());
    await afterAutoStartWindow();
    expect(tourClosed()).toBe(true);

    rtl.fireEvent.click(button("Abrir o tour pela página"));
    await finishTour();
    expect(completeCalls()).toHaveLength(1);
  });

  it.each([
    { how: "Esc", close: () => rtl.fireEvent.keyUp(window, { key: "Escape" }) },
    { how: "X", close: () => rtl.fireEvent.click(button("Fechar")) },
  ])("fechar pelo $how no meio do tour não grava a conclusão", async ({ close }) => {
    await load([COMPLETE_OK]);
    mount(null);
    await waitForStep("Configurações");
    rtl.fireEvent.click(button("Prosseguir"));
    await waitForStep("Pacientes");

    close();

    await rtl.waitFor(() => expect(tourClosed()).toBe(true));
    await afterAutoStartWindow();
    expect(completeCalls()).toEqual([]);
  });

  it("fecha o tour sem mostrar erro quando a gravação da conclusão falha", async () => {
    await load([COMPLETE_THROTTLED]);
    mount(null);

    await finishTour();
    await rtl.waitFor(() => expect(completeCalls()).toHaveLength(1));
    await afterAutoStartWindow();

    expect(tourClosed()).toBe(true);
    expect(rtl.screen.queryByText(/Não foi possível|Muitas tentativas/)).not.toBeInTheDocument();
  });
});

describe("SetupTourButton, quando o botão do topo aparece", () => {
  it("aparece como Ajuda para quem não concluiu o tour, mesmo sem ver a clínica", async () => {
    await load([]);
    mount(null);

    expect(button("Ajuda")).toBe(helpButton());
  });

  it("aparece como Configure sua clínica com o ponto para quem já concluiu o tour e vê a clínica ainda pendente", async () => {
    await load([PENDING_GUIDE]);
    mount(COMPLETED_AT, WITH_CLINIC);

    const help = await rtl.screen.findByRole("button", { name: /Configure sua clínica/ });
    expect(help).toBe(helpButton());
    expect(help.querySelector("[aria-hidden].rounded-full")).toBeInTheDocument();
  });

  it.each([
    { who: "não vê a clínica, mesmo com a clínica pendente", permissions: PERMISSIONS, routes: [PENDING_GUIDE], fetchesGuide: false },
    { who: "vê a clínica já configurada", permissions: WITH_CLINIC, routes: [], fetchesGuide: true },
  ])("não aparece para quem já concluiu o tour e $who", async ({ permissions, routes, fetchesGuide }) => {
    await load(routes);
    mount(COMPLETED_AT, permissions);

    if (fetchesGuide) await rtl.waitFor(() => expect(guideCalls()).toHaveLength(1));
    await afterAutoStartWindow();

    expect(helpButton()).toBeNull();
    expect(guideCalls()).toHaveLength(fetchesGuide ? 1 : 0);
  });

  it.each([
    { status: 500, code: "INTERNAL_ERROR" },
    { status: 403, code: "FORBIDDEN" },
  ])("aparece como Ajuda, sem Configure sua clínica, para quem já concluiu o tour e vê a clínica quando o progresso falha com $status", async ({ status, code }) => {
    await load([{ path: "/api/v1/clinic/setup-guide", status, body: { error: true, code } }]);
    mount(COMPLETED_AT, WITH_CLINIC);

    const help = await rtl.screen.findByRole("button", { name: "Ajuda" }, { timeout: 3000 });
    expect(help).toBe(helpButton());
    expect(rtl.screen.queryByText("Configure sua clínica")).not.toBeInTheDocument();
  });

  it("não aparece enquanto o progresso da clínica carrega para quem já concluiu o tour", async () => {
    await load([PENDING_GUIDE]);
    await holdGuide();
    mount(COMPLETED_AT, WITH_CLINIC);

    await afterAutoStartWindow();

    expect(jest.mocked(globalThis.fetch).mock.calls.map(([url]) => String(url))).toEqual([
      expect.stringContaining("/api/v1/clinic/setup-guide"),
    ]);
    expect(helpButton()).toBeNull();
  });
});
