import { act, screen } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import {
  CANCELED_SUBSCRIPTION_BODY,
  CANCELED_SUBSCRIPTION_TOAST,
  NETWORK_MESSAGE,
  rejectFetchAsOffline,
  renderHookWithToasts,
  toastsSettled,
} from "../../../../tests/support/toastHook";
import { useDeleteClientAlert, useSaveClientAlert } from "./useClientAlerts";

const ALERTS_PATH = "/api/proxy/api/v1/clients/c1/alerts";

async function saveAlert(id?: string) {
  const { result } = renderHookWithToasts(() => useSaveClientAlert("c1"));
  await act(() =>
    result.current.mutateAsync({ id, type: "allergy", description: "Alergia a látex" }).catch(() => undefined),
  );
  return result;
}

async function deleteAlert() {
  const { result } = renderHookWithToasts(() => useDeleteClientAlert("c1"));
  await act(() => result.current.mutateAsync("al1").catch(() => undefined));
}

describe("alertas do paciente com a escrita recusada", () => {
  it.each([
    { acao: "a criação", method: "POST", path: ALERTS_PATH, run: () => saveAlert() },
    { acao: "a edição", method: "PUT", path: `${ALERTS_PATH}/al1`, run: () => saveAlert("al1") },
    { acao: "a remoção", method: "DELETE", path: `${ALERTS_PATH}/al1`, run: deleteAlert },
  ])(
    "no 403 de assinatura cancelada, $acao mostra ao owner o motivo e o caminho para reativar",
    async ({ method, path, run }) => {
      mockFetch([{ method, path, status: 403, body: CANCELED_SUBSCRIPTION_BODY }]);

      await run();

      expect(await screen.findByText(CANCELED_SUBSCRIPTION_TOAST)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
    },
  );

  it("sem conexão, salvar o alerta mostra a mensagem de rede no lugar da genérica", async () => {
    rejectFetchAsOffline();

    await saveAlert();

    expect(await screen.findByText(NETWORK_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível salvar o alerta.")).not.toBeInTheDocument();
  });

  it("no 422, devolve só os erros dos campos do formulário e não mostra toast", async () => {
    mockFetch([
      {
        method: "POST",
        path: ALERTS_PATH,
        status: 422,
        body: {
          code: "VALIDATION_ERROR",
          details: { description: ["Descreva o alerta."], client_id: ["Paciente inativo."] },
        },
      },
    ]);

    const result = await saveAlert();
    await toastsSettled();

    expect(result.current.error?.fields).toEqual({ description: "Descreva o alerta." });
    expect(screen.queryByText("Descreva o alerta.")).not.toBeInTheDocument();
  });
});
