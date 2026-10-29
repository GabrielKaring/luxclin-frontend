import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TERMINAL_MESSAGE } from "@/shared/lib/http-error";
import { AppLayout } from "@/shared/ui";
import { mockFetch, type FakeRoute } from "../../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper, renderWithProviders } from "../../../../tests/support/render";
import { SetupTourButton } from "./SetupTourButton";
import { SetupTourProvider, useSetupTourLauncher } from "./SetupTourProvider";

let mockPathname = "/dashboard";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

jest.setTimeout(15000);

const PERMISSIONS = ["patients.view", "patients.create", "dashboard.view"];
const WITH_CLINIC = ["settings.view-clinic", ...PERMISSIONS];
const SETUP_GUIDE_PATH = "/api/v1/clinic/setup-guide";

function guide(completedAt: string | null, pending: string[]): FakeRoute {
  const keys = ["clinic", "team", "rooms", "procedures", "patients", "appointments"];
  return {
    path: SETUP_GUIDE_PATH,
    body: { data: { completed_at: completedAt, steps: keys.map((key) => ({ key, completed: !pending.includes(key) })) } },
  };
}

const COMPLETED_AT = "2026-10-08T14:03:12.000000Z";
const FINISHED_GUIDE = guide(COMPLETED_AT, []);

function PageTourLauncher() {
  const { start } = useSetupTourLauncher();
  return (
    <button type="button" onClick={start}>
      Abrir o tour pela página
    </button>
  );
}

function renderLayout(permissions = PERMISSIONS, tourCompletedAt: string | null = COMPLETED_AT) {
  renderWithProviders(
    <SetupTourProvider permissions={permissions} tourCompletedAt={tourCompletedAt}>
      <AppLayout permissions={permissions} help={<SetupTourButton />}>
        <PageTourLauncher />
      </AppLayout>
    </SetupTourProvider>,
  );
}

function openFromPage() {
  fireEvent.click(button("Abrir o tour pela página"));
}

function popoverTitle() {
  return document.querySelector(".driver-popover-title")?.textContent;
}

function popover() {
  return within(document.querySelector<HTMLElement>(".driver-popover")!);
}

async function waitForStep(title: string) {
  await waitFor(() => {
    expect(popoverTitle()).toBe(title);
    expect(document.querySelectorAll(".driver-overlay")).toHaveLength(1);
  });
}

function button(name: string | RegExp) {
  return screen.getByRole("button", { name });
}

function helpButton() {
  return document.querySelector<HTMLElement>('button[data-tour="help"]')!;
}

function tourClosed() {
  return document.querySelector(".driver-popover") === null && document.querySelector(".driver-overlay") === null;
}

function badges() {
  return ["Concluído", "Pendente", "Próximo passo"].filter((text) => popover().queryByText(text) !== null);
}

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  mockPathname = "/dashboard";
  mockFetch([FINISHED_GUIDE]);
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("SetupTourButton", () => {
  it("abre o tour pelo botão do topo e navega com Prosseguir e Voltar até Concluir, sem deixar o overlay", async () => {
    mockFetch([guide(null, ["patients"])]);
    const user = userEvent.setup({ delay: null });
    renderLayout(WITH_CLINIC);

    await user.click(await screen.findByRole("button", { name: /Configure sua clínica/ }));

    await waitForStep("Configurações");
    expect(screen.getByRole("link", { name: /Configurações/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("button", { name: "Voltar" })).not.toBeInTheDocument();

    await user.click(button("Prosseguir"));
    await waitForStep("Pacientes");

    await user.click(button("Voltar"));
    await waitForStep("Configurações");

    await user.click(button("Prosseguir"));
    await waitForStep("Pacientes");
    await user.click(button("Prosseguir"));
    await waitForStep("Dashboard");
    await user.click(button("Prosseguir"));
    await waitForStep("Ajuda");
    expect(helpButton()).toHaveAttribute("aria-expanded", "true");

    await user.click(button("Concluir"));
    await waitFor(() => expect(tourClosed()).toBe(true));
  });

  it("passa a destacar o item da barra lateral quando ela aparece no meio do tour", async () => {
    const user = userEvent.setup({ delay: null });
    renderLayout();
    const sidebar = screen.getByRole("complementary");
    sidebar.style.display = "none";

    openFromPage();
    await waitForStep("Configurações");
    expect(button("Abrir menu")).toHaveClass("driver-active-element");

    sidebar.style.display = "";
    await user.click(button("Prosseguir"));

    await waitForStep("Pacientes");
    await waitFor(() =>
      expect(within(sidebar).getByRole("link", { name: /Pacientes/ })).toHaveClass("driver-active-element"),
    );
  });

  it("sem o botão do topo, mostra o último passo centralizado na tela, sem cair no menu", async () => {
    const user = userEvent.setup({ delay: null });
    renderLayout();
    expect(document.querySelector('[data-tour="help"]')).toBeNull();

    openFromPage();
    await waitForStep("Configurações");
    await user.click(button("Prosseguir"));
    await waitForStep("Pacientes");
    await user.click(button("Prosseguir"));
    await waitForStep("Dashboard");
    await user.click(button("Prosseguir"));
    await waitForStep("Ajuda");

    await waitFor(() => expect(document.getElementById("driver-dummy-element")).toHaveClass("driver-active-element"));
  });

  it("reabre um único tour, do primeiro passo, quando a página abre o tour de novo no meio dele", async () => {
    const user = userEvent.setup({ delay: null });
    renderLayout();

    openFromPage();
    await waitForStep("Configurações");
    await user.click(button("Prosseguir"));
    await waitForStep("Pacientes");

    openFromPage();

    await waitForStep("Configurações");
    expect(document.querySelectorAll(".driver-popover")).toHaveLength(1);
  });

  describe("progresso da clínica ao trocar de tela", () => {
    function renderNavigable(permissions: string[]) {
      const layout = () => (
        <SetupTourProvider permissions={permissions} tourCompletedAt={COMPLETED_AT}>
          <AppLayout permissions={permissions} help={<SetupTourButton />}>
            <PageTourLauncher />
          </AppLayout>
        </SetupTourProvider>
      );
      const view = render(layout(), { wrapper: queryWrapper(createTestQueryClient()) });
      return (pathname: string) => {
        mockPathname = pathname;
        view.rerender(layout());
      };
    }

    function guideCalls(calls: { url: string }[]) {
      return calls.filter((call) => call.url.includes(SETUP_GUIDE_PATH));
    }

    it("com a clínica pendente, busca o progresso de novo e tira o Configure sua clínica quando ele volta concluído", async () => {
      const answers = [guide(null, ["patients"]).body, FINISHED_GUIDE.body];
      const calls = mockFetch([{ path: SETUP_GUIDE_PATH, body: () => answers.shift() ?? FINISHED_GUIDE.body }]);
      const navigate = renderNavigable(WITH_CLINIC);
      await screen.findByText("Configure sua clínica");

      navigate("/patients");

      await waitFor(() => expect(screen.queryByText("Configure sua clínica")).not.toBeInTheDocument());
      expect(guideCalls(calls)).toHaveLength(2);
    });

    it.each([
      { who: "a clínica já está configurada", permissions: WITH_CLINIC, route: FINISHED_GUIDE, fetches: 1 },
      { who: "o usuário não vê a clínica", permissions: PERMISSIONS, route: guide(null, ["patients"]), fetches: 0 },
    ])("não busca o progresso de novo quando $who", async ({ permissions, route, fetches }) => {
      const calls = mockFetch([route]);
      const navigate = renderNavigable(permissions);
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      navigate("/patients");
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));

      expect(guideCalls(calls)).toHaveLength(fetches);
    });
  });

  describe("progresso da clínica", () => {
    it("marca como próximo passo o primeiro pendente com selo entre os passos visíveis e deixa sem selo os demais", async () => {
      mockFetch([guide(null, ["team", "patients", "appointments"])]);
      const user = userEvent.setup({ delay: null });
      renderLayout(WITH_CLINIC);

      await user.click(await screen.findByRole("button", { name: /Configure sua clínica/ }));
      await waitForStep("Configurações");
      await waitFor(() => expect(badges()).toEqual(["Concluído"]));

      await user.click(button("Prosseguir"));
      await waitForStep("Pacientes");
      await waitFor(() => expect(badges()).toEqual(["Pendente", "Próximo passo"]));

      await user.click(button("Prosseguir"));
      await waitForStep("Dashboard");
      expect(badges()).toEqual([]);

      await user.click(button("Prosseguir"));
      await waitForStep("Ajuda");
      expect(badges()).toEqual([]);
    });

    it("sem ver a clínica, não busca o progresso e nenhum passo mostra selo nem carregando", async () => {
      const calls = mockFetch([guide(null, ["clinic", "patients"])]);
      const user = userEvent.setup({ delay: null });
      renderLayout(PERMISSIONS);

      openFromPage();
      await waitForStep("Configurações");
      await user.click(button("Prosseguir"));
      await waitForStep("Pacientes");

      expect(badges()).toEqual([]);
      expect(popover().queryByText("Carregando o progresso")).not.toBeInTheDocument();
      expect(calls.filter((call) => call.url.includes(SETUP_GUIDE_PATH))).toEqual([]);
    });

    it("mostra o selo carregando enquanto o progresso não chega, sem impedir o tour de avançar", async () => {
      globalThis.fetch = jest.fn(() => new Promise<Response>(() => undefined)) as typeof fetch;
      const user = userEvent.setup({ delay: null });
      renderLayout(WITH_CLINIC);

      openFromPage();
      await waitForStep("Configurações");
      await waitFor(() => expect(popover().getByText("Carregando o progresso")).toBeInTheDocument());

      await user.click(button("Prosseguir"));
      await waitForStep("Pacientes");
    });

    it("avisa a falha do progresso e busca de novo pelo tentar novamente", async () => {
      mockFetch([{ path: SETUP_GUIDE_PATH, status: 429, body: { error: true, code: "TOO_MANY_REQUESTS" } }]);
      const user = userEvent.setup({ delay: null });
      renderLayout(WITH_CLINIC);

      openFromPage();
      await waitForStep("Configurações");
      await waitFor(() => expect(popover().getByText("Não foi possível carregar o progresso")).toBeInTheDocument());
      expect(badges()).toEqual([]);

      mockFetch([guide(null, ["clinic"])]);
      await user.click(popover().getByRole("button", { name: "Tentar novamente" }));

      await waitFor(() => expect(badges()).toEqual(["Pendente", "Próximo passo"]));
      expect(popover().queryByText("Não foi possível carregar o progresso")).not.toBeInTheDocument();
    });

    it.each([
      { cause: "o acesso é negado", route: { path: SETUP_GUIDE_PATH, status: 403, body: { error: true, code: "FORBIDDEN" } } },
      { cause: "a resposta vem sem a lista de passos", route: { path: SETUP_GUIDE_PATH, body: { data: { completed_at: null, steps: "clinic" } } } },
    ])("mantém o tour e busca de novo o progresso pelo tentar novamente quando $cause", async ({ route }) => {
      mockFetch([route]);
      const user = userEvent.setup({ delay: null });
      renderLayout(WITH_CLINIC);

      openFromPage();
      await waitForStep("Configurações");
      await waitFor(() => expect(popover().getByText("Não foi possível carregar o progresso")).toBeInTheDocument());
      expect(popover().queryByText(TERMINAL_MESSAGE)).not.toBeInTheDocument();

      await user.click(button("Prosseguir"));
      await waitForStep("Pacientes");

      mockFetch([guide(null, ["patients"])]);
      await user.click(popover().getByRole("button", { name: "Tentar novamente" }));

      await waitFor(() => expect(badges()).toEqual(["Pendente", "Próximo passo"]));
      expect(popover().queryByText("Não foi possível carregar o progresso")).not.toBeInTheDocument();
    });

    describe("posição na tela, com o React renderizando no tempo do driver", () => {
      const MENU_ORDER = ["/settings", "/patients", "/dashboard"];
      const MENU_ITEM_GAP = 60;
      const HELP_ICON_WIDTH = 32;
      const HELP_WIDE_WIDTH = 200;
      const STAGE_PADDING = 10;
      const DRIVER_TRANSITION_MS = 400;

      function rect(top: number, left: number, width: number, height: number) {
        return { top, left, width, height, x: left, y: top, bottom: top + height, right: left + width, toJSON: () => ({}) } as DOMRect;
      }

      function menuItemTop(target: string) {
        return 40 + MENU_ORDER.indexOf(target) * MENU_ITEM_GAP;
      }

      function popoverBottom() {
        return Number.parseFloat(document.querySelector<HTMLElement>(".driver-popover")!.style.bottom);
      }

      function cutoutWidth() {
        const d = document.querySelector(".driver-overlay path")?.getAttribute("d") ?? "";
        return Number(/ h(\d+) /.exec(d)?.[1]);
      }

      function transitionEnds() {
        return new Promise((resolve) => setTimeout(resolve, DRIVER_TRANSITION_MS * 2));
      }

      function next() {
        document.querySelector<HTMLElement>(".driver-popover-next-btn")!.click();
      }

      let actEnvironment: unknown;

      beforeEach(() => {
        actEnvironment = (globalThis as { IS_REACT_ACT_ENVIRONMENT?: unknown }).IS_REACT_ACT_ENVIRONMENT;
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: unknown }).IS_REACT_ACT_ENVIRONMENT = false;
        jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
          const target = this.getAttribute("data-tour");
          if (target === "help") {
            return rect(10, 700, this.textContent?.includes("Configure") ? HELP_WIDE_WIDTH : HELP_ICON_WIDTH, 32);
          }
          if (target && MENU_ORDER.includes(target)) return rect(menuItemTop(target), 0, 200, 40);
          if (this.classList.contains("driver-popover")) return rect(0, 0, 300, 150);
          return rect(0, 0, 0, 0);
        });
      });

      afterEach(() => {
        jest.restoreAllMocks();
        (globalThis as { IS_REACT_ACT_ENVIRONMENT?: unknown }).IS_REACT_ACT_ENVIRONMENT = actEnvironment;
      });

      it("ancora o popover do passo com selo no item do menu desse passo, não no do passo anterior", async () => {
        mockFetch([guide(null, ["patients"])]);
        renderLayout(WITH_CLINIC);

        fireEvent.click(await screen.findByRole("button", { name: /Configure sua clínica/ }));
        await waitForStep("Configurações");
        await waitFor(() => expect(badges()).toEqual(["Concluído"]));
        await transitionEnds();
        const settingsBottom = popoverBottom();

        next();

        await waitForStep("Pacientes");
        await transitionEnds();
        expect(settingsBottom - popoverBottom()).toBe(menuItemTop("/patients") - menuItemTop("/settings"));
      });

      it("acompanha o Ajuda no recorte do overlay quando ele cresce com o progresso chegando durante o tour", async () => {
        let release: (response: Response) => void = () => undefined;
        globalThis.fetch = jest.fn(() => new Promise<Response>((resolve) => (release = resolve))) as typeof fetch;
        renderLayout(WITH_CLINIC, null);

        await waitForStep("Configurações");
        next();
        await waitForStep("Pacientes");
        next();
        await waitForStep("Dashboard");
        next();
        await waitForStep("Ajuda");
        await transitionEnds();
        expect(cutoutWidth()).toBe(HELP_ICON_WIDTH + STAGE_PADDING);

        const pendingGuide = { data: { completed_at: null, steps: [] } };
        const response = {
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          json: async () => pendingGuide,
          text: async () => JSON.stringify(pendingGuide),
          clone: () => response,
        } as unknown as Response;
        release(response);

        await screen.findByRole("button", { name: /Configure sua clínica/ });
        await waitFor(() => expect(cutoutWidth()).toBe(HELP_WIDE_WIDTH + STAGE_PADDING));
      });
    });

    it("abaixo de 375px tira o texto só da vista, mantendo o nome acessível e o ponto sem encolher", async () => {
      mockFetch([guide(null, ["patients"])]);
      renderLayout(WITH_CLINIC);

      const help = await screen.findByRole("button", { name: /Configure sua clínica/ });
      const label = within(help).getByText("Configure sua clínica");
      expect(label).toHaveClass("max-[375px]:sr-only");
      expect(label).not.toHaveClass("sr-only");
      expect(label.className).not.toMatch(/hidden/);
      expect(help.querySelector("[aria-hidden].rounded-full")).toHaveClass("size-2", "shrink-0");
    });
  });
});
