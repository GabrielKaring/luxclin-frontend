import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppLayout } from "@/shared/ui";
import { SetupTourButton } from "./SetupTourButton";

jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

const PERMISSIONS = ["patients.view", "dashboard.view"];

function renderLayout() {
  render(
    <AppLayout permissions={PERMISSIONS} help={<SetupTourButton permissions={PERMISSIONS} />}>
      <p>conteúdo</p>
    </AppLayout>,
  );
}

function popoverTitle() {
  return document.querySelector(".driver-popover-title")?.textContent;
}

async function waitForStep(title: string) {
  await waitFor(() => {
    expect(popoverTitle()).toBe(title);
    expect(document.querySelectorAll(".driver-overlay")).toHaveLength(1);
  });
}

function button(name: string) {
  return screen.getByRole("button", { name });
}

function tourClosed() {
  return document.querySelector(".driver-popover") === null && document.querySelector(".driver-overlay") === null;
}

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("SetupTourButton", () => {
  it("abre o tour pelo Ajuda e navega com Prosseguir e Voltar até Concluir, sem deixar o overlay", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(button("Ajuda"));

    await waitForStep("Configurações");
    expect(screen.getByRole("link", { name: /Configurações/ })).toHaveAttribute("aria-expanded", "true");
    expect(screen.queryByRole("button", { name: "Voltar" })).not.toBeInTheDocument();

    await user.click(button("Prosseguir"));
    await waitForStep("Pacientes");

    await user.click(button("Voltar"));
    await waitForStep("Configurações");

    await user.click(button("Prosseguir"));
    await user.click(button("Prosseguir"));
    await waitForStep("Dashboard");
    await user.click(button("Prosseguir"));
    await waitForStep("Ajuda");
    expect(button("Ajuda")).toHaveAttribute("aria-expanded", "true");

    await user.click(button("Concluir"));
    await waitFor(() => expect(tourClosed()).toBe(true));
  });

  it.each([
    { how: "Esc", close: () => fireEvent.keyUp(window, { key: "Escape" }) },
    { how: "X", close: () => fireEvent.click(button("Fechar")) },
  ])("fecha o tour pelo $how sem deixar o overlay", async ({ close }) => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(button("Ajuda"));
    await waitForStep("Configurações");

    close();

    await waitFor(() => expect(tourClosed()).toBe(true));
  });

  it("reabre um único tour quando o Ajuda é clicado de novo", async () => {
    const user = userEvent.setup();
    renderLayout();

    await user.click(button("Ajuda"));
    await waitForStep("Configurações");
    await user.click(button("Prosseguir"));
    await waitForStep("Pacientes");

    fireEvent.click(button("Ajuda"));

    await waitForStep("Configurações");
    expect(document.querySelectorAll(".driver-popover")).toHaveLength(1);
  });
});
