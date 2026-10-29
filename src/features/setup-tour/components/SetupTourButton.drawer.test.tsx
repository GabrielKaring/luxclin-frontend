import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppLayout, MobileNavProvider } from "@/shared/ui";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { SetupTourButton } from "./SetupTourButton";
import { SetupTourProvider, useSetupTourLauncher } from "./SetupTourProvider";

jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

jest.setTimeout(15000);

const PERMISSIONS = ["patients.view", "patients.create", "dashboard.view"];
const COMPLETED_AT = "2026-10-08T14:03:12.000000Z";
const DRIVER_TRANSITION_MS = 400;

type User = ReturnType<typeof userEvent.setup>;

function PageTourLauncher() {
  const { start } = useSetupTourLauncher();
  return (
    <button type="button" onClick={start}>
      Abrir o tour pela página
    </button>
  );
}

function renderLayout({ phone }: { phone: boolean }) {
  renderWithProviders(
    <MobileNavProvider>
      <SetupTourProvider permissions={PERMISSIONS} tourCompletedAt={COMPLETED_AT}>
        <AppLayout permissions={PERMISSIONS} help={<SetupTourButton />}>
          <PageTourLauncher />
        </AppLayout>
      </SetupTourProvider>
    </MobileNavProvider>,
  );
  if (phone) screen.getByRole("complementary").style.display = "none";
}

function drawer() {
  return screen.queryByRole("dialog", { name: "Menu" });
}

function drawerOverlay() {
  return document.querySelector<HTMLElement>('[data-slot="overlay"]');
}

function popoverButton(name: string) {
  return within(document.querySelector<HTMLElement>(".driver-popover")!).getByRole("button", { name });
}

function tourClosed() {
  return document.querySelector(".driver-popover") === null && document.querySelector(".driver-overlay") === null;
}

async function waitForStep(title: string) {
  await waitFor(() => expect(document.querySelector(".driver-popover-title")?.textContent).toBe(title));
}

function transitionEnds() {
  return new Promise((resolve) => setTimeout(resolve, DRIVER_TRANSITION_MS * 2));
}

async function expectHighlightedInDrawer(name: RegExp) {
  await waitFor(() => expect(within(drawer()!).getByRole("link", { name })).toHaveClass("driver-active-element"));
  await transitionEnds();
}

async function openTour(user: User) {
  await user.click(screen.getByRole("button", { name: "Abrir o tour pela página" }));
  await waitForStep("Configurações");
}

async function advanceTo(user: User, ...titles: string[]) {
  for (const title of titles) {
    await user.click(popoverButton("Prosseguir"));
    await waitForStep(title);
  }
}

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  mockFetch([]);
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("tour com a gaveta do menu no celular", () => {
  it("abre a gaveta sem overlay e destaca o item dentro dela, não o botão do menu", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderLayout({ phone: true });

    await openTour(user);

    await expectHighlightedInDrawer(/Configurações/);
    expect(screen.getByRole("button", { name: "Abrir menu" })).not.toHaveClass("driver-active-element");
    expect(drawerOverlay()).toBeNull();
  });

  it("mantém a gaveta aberta ao clicar no texto do balão, em Prosseguir e em Voltar, movendo o destaque entre os itens dela", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderLayout({ phone: true });
    await openTour(user);
    await expectHighlightedInDrawer(/Configurações/);

    await user.click(document.querySelector<HTMLElement>(".driver-popover-description")!);
    await transitionEnds();
    expect(within(drawer()!).getByRole("link", { name: /Configurações/ })).toHaveClass("driver-active-element");

    await user.click(popoverButton("Prosseguir"));
    await waitForStep("Pacientes");
    await expectHighlightedInDrawer(/Pacientes/);

    await user.click(popoverButton("Voltar"));
    await waitForStep("Configurações");
    await expectHighlightedInDrawer(/Configurações/);
  });

  it.each([
    { how: "com Esc", close: (user: User) => user.keyboard("{Escape}") },
    { how: "pelo X do balão", close: (user: User) => user.click(popoverButton("Fechar")) },
  ])("fecha o tour e a gaveta $how", async ({ close }) => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderLayout({ phone: true });
    await openTour(user);
    await expectHighlightedInDrawer(/Configurações/);

    await close(user);

    await waitFor(() => expect(tourClosed()).toBe(true));
    await waitFor(() => expect(drawer()).not.toBeInTheDocument());
  });

  it("fecha a gaveta quando o tour é fechado com Esc logo ao abrir, antes de o primeiro passo terminar de entrar", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderLayout({ phone: true });
    await user.click(screen.getByRole("button", { name: "Abrir o tour pela página" }));

    await user.keyboard("{Escape}");

    await waitFor(() => expect(tourClosed()).toBe(true));
    await transitionEnds();
    expect(drawer()).not.toBeInTheDocument();
  });

  it("fecha a gaveta no último passo e reabre ao voltar dele para um item do menu", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderLayout({ phone: true });
    await openTour(user);

    await advanceTo(user, "Pacientes", "Dashboard", "Ajuda");
    await waitFor(() => expect(drawer()).not.toBeInTheDocument());

    await user.click(popoverButton("Voltar"));
    await waitForStep("Dashboard");
    await expectHighlightedInDrawer(/Dashboard/);
  });

  it("depois de um tour, a gaveta aberta pelo menu volta a ser modal e fecha com Esc e com clique fora", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderLayout({ phone: true });
    await openTour(user);
    await expectHighlightedInDrawer(/Configurações/);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(drawer()).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Abrir menu" }));
    await screen.findByRole("dialog", { name: "Menu" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(drawer()).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Abrir menu" }));
    await screen.findByRole("dialog", { name: "Menu" });
    await user.pointer({ keys: "[MouseLeft]", target: drawerOverlay()! });
    await waitFor(() => expect(drawer()).not.toBeInTheDocument());
  });

  it("no desktop não abre a gaveta e destaca o item da barra lateral", async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderLayout({ phone: false });

    await openTour(user);

    await waitFor(() =>
      expect(within(screen.getByRole("complementary")).getByRole("link", { name: /Configurações/ })).toHaveClass(
        "driver-active-element",
      ),
    );
    expect(drawer()).not.toBeInTheDocument();
  });
});
