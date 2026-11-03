import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../../tests/support/render";
import { ResendInviteCard } from "./ResendInviteCard";

describe("reenvio do convite", () => {
  it("sem rede anuncia como alerta que não foi possível falar com o servidor", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    const user = userEvent.setup();
    renderWithProviders(<ResendInviteCard />);

    const submit = screen.getByRole("button", { name: "Enviar novo link" });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.type(screen.getByLabelText("E-mail"), "ana@clinica.com");
    await user.click(submit);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível falar com o servidor. Verifique a conexão.",
    );
  });
});
