import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppLayout } from "./AppLayout";

jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

const PERMISSIONS = ["dashboard.view", "appointments.view-all"];
const USER = { name: "Bia Souza", role: "Recepção" };

function renderLayout(onLogout = jest.fn()) {
  render(
    <AppLayout permissions={PERMISSIONS} counts={{ appointments: 7 }} user={USER} onLogout={onLogout}>
      <p>conteúdo</p>
    </AppLayout>,
  );
  return onLogout;
}

function menuButton() {
  return screen.getByRole("button", { name: "Abrir menu" });
}

function linkNames(container: HTMLElement) {
  return within(container)
    .getAllByRole("link")
    .map((link) => link.textContent);
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(menuButton());
  return screen.findByRole("dialog", { name: "Menu" });
}

describe("menu da área da clínica no celular", () => {
  it("abre com os mesmos itens, contadores, usuário e Sair da barra lateral", async () => {
    const user = userEvent.setup();
    const onLogout = renderLayout();

    const sidebarLinks = linkNames(screen.getByRole("complementary"));

    const menu = await openMenu(user);

    expect(linkNames(menu)).toEqual(["Dashboard", "Agenda7", "Configurações"]);
    expect(linkNames(menu)).toEqual(sidebarLinks);
    expect(within(menu).getByText("Bia Souza")).toBeInTheDocument();

    await user.click(within(menu).getByRole("button", { name: "Sair" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it("fecha ao navegar por um item e devolve o foco ao botão do menu", async () => {
    const user = userEvent.setup();
    renderLayout();

    const menu = await openMenu(user);
    await user.click(within(menu).getByRole("link", { name: /Agenda/ }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(menuButton()).toHaveFocus();
  });

  it.each([
    { how: "com Esc", close: (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Escape}") },
    {
      how: "com clique fora",
      close: (user: ReturnType<typeof userEvent.setup>) =>
        user.pointer({ keys: "[MouseLeft]", target: document.querySelector<HTMLElement>('[data-slot="overlay"]')! }),
    },
  ])("fecha $how e devolve o foco ao botão do menu", async ({ close }) => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    renderLayout();

    await openMenu(user);
    await close(user);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(menuButton()).toHaveFocus();
  });
});
