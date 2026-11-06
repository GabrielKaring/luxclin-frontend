import { act, screen } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import {
  CANCELED_SUBSCRIPTION_BODY,
  CANCELED_SUBSCRIPTION_TOAST,
  NETWORK_MESSAGE,
  rejectFetchAsOffline,
  renderHookWithToasts,
} from "../../../../tests/support/toastHook";
import { useExecuteAnonymize, useExecuteExport, useRegisterPrivacyRequest } from "./usePrivacyRequests";

const ACTIONS = [
  {
    acao: "o registro do pedido",
    path: "/api/proxy/api/v1/privacy/requests/clients/c1",
    run: async () => {
      const { result } = renderHookWithToasts(() => useRegisterPrivacyRequest("c1"));
      await act(() =>
        result.current.mutateAsync({ type: "export", channel: "phone", notes: "" }).catch(() => undefined),
      );
    },
  },
  {
    acao: "a exportação",
    path: "/api/proxy/api/v1/privacy/requests/r1/export",
    run: async () => {
      const { result } = renderHookWithToasts(() => useExecuteExport("c1"));
      await act(() => result.current.mutateAsync("r1").catch(() => undefined));
    },
  },
  {
    acao: "a anonimização",
    path: "/api/proxy/api/v1/privacy/requests/r1/anonymize",
    run: async () => {
      const { result } = renderHookWithToasts(() => useExecuteAnonymize("c1"));
      await act(() => result.current.mutateAsync("r1").catch(() => undefined));
    },
  },
];

const [REGISTER, EXPORT] = ACTIONS;

describe("pedidos LGPD com a escrita recusada", () => {
  it.each(ACTIONS)(
    "no 403 de assinatura cancelada, $acao mostra ao owner o motivo e o caminho para reativar",
    async ({ path, run }) => {
      mockFetch([{ method: "POST", path, status: 403, body: CANCELED_SUBSCRIPTION_BODY }]);

      await run();

      expect(await screen.findByText(CANCELED_SUBSCRIPTION_TOAST)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
    },
  );

  it("sem conexão, o registro do pedido mostra a mensagem de rede no lugar da genérica", async () => {
    rejectFetchAsOffline();

    await REGISTER.run();

    expect(await screen.findByText(NETWORK_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível registrar a solicitação.")).not.toBeInTheDocument();
  });

  it.each([
    {
      caso: "o conflito mostra o motivo do servidor",
      status: 409,
      body: { code: "RESOURCE_CONFLICT", message: "A solicitação já foi executada." },
      mensagem: "A solicitação já foi executada.",
    },
    {
      caso: "a falha sem motivo mostra a mensagem da exportação",
      status: 500,
      body: { code: "SERVER_ERROR" },
      mensagem: "Erro ao executar a exportação.",
    },
  ])("na exportação, $caso", async ({ status, body, mensagem }) => {
    mockFetch([{ method: "POST", path: EXPORT.path, status, body }]);

    await EXPORT.run();

    expect(await screen.findByText(mensagem)).toBeInTheDocument();
  });

  it.each([
    { ...EXPORT, motivo: "vazio", message: "", mensagem: "Erro ao executar a exportação." },
    { ...REGISTER, motivo: "só com espaços", message: "   ", mensagem: "Não foi possível registrar a solicitação." },
  ])("no conflito com o motivo $motivo, $acao mostra o texto padrão", async ({ path, run, message, mensagem }) => {
    mockFetch([{ method: "POST", path, status: 409, body: { code: "RESOURCE_CONFLICT", message } }]);

    await run();

    expect(await screen.findByText(mensagem)).toBeInTheDocument();
  });
});
