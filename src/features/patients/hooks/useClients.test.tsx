import { act, screen } from "@testing-library/react";
import type { Client } from "@/shared/types/client";
import { mockFetch } from "../../../../tests/support/fetch";
import {
  CANCELED_SUBSCRIPTION_BODY,
  CANCELED_SUBSCRIPTION_TOAST,
  NETWORK_MESSAGE,
  rejectFetchAsOffline,
  renderHookWithToasts,
} from "../../../../tests/support/toastHook";
import type { ClientSchema } from "../schemas";
import { useCreateClient, useDeactivateClient, useDeleteClient, useUpdateClient } from "./useClients";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), refresh: jest.fn() }),
}));

const CLIENTS_PATH = "/api/proxy/api/v1/clients";

const FORM: ClientSchema = {
  full_name: "Ana Lima Souza",
  cpf: "529.982.247-25",
  birth_date: "1990-05-10",
  phone: "(11) 98765-4321",
  email: "",
  gender: "female",
  notes: "",
  guardian_name: "",
  guardian_cpf: "",
  is_vip: false,
};

const ANA = { id: "c1", full_name: "Ana Lima Souza" } as Client;

async function createClient() {
  const { result } = renderHookWithToasts(() => useCreateClient());
  await act(() => result.current.mutateAsync(FORM).catch(() => undefined));
}

async function updateClient() {
  const { result } = renderHookWithToasts(() => useUpdateClient("c1"));
  await act(() => result.current.mutateAsync(FORM).catch(() => undefined));
}

async function deactivateClient() {
  const { result } = renderHookWithToasts(() => useDeactivateClient());
  await act(() => result.current.mutateAsync("c1").catch(() => undefined));
}

async function deleteClient() {
  const { result } = renderHookWithToasts(() => useDeleteClient());
  await act(() => result.current.mutateAsync(ANA).catch(() => undefined));
}

describe("pacientes com a escrita recusada", () => {
  it.each([
    { acao: "o cadastro", method: "POST", path: CLIENTS_PATH, run: createClient },
    { acao: "a edição", method: "PUT", path: `${CLIENTS_PATH}/c1`, run: updateClient },
    { acao: "a inativação", method: "DELETE", path: `${CLIENTS_PATH}/c1`, run: deactivateClient },
  ])(
    "no 403 de assinatura cancelada, $acao mostra ao owner o motivo e o caminho para reativar",
    async ({ method, path, run }) => {
      mockFetch([{ method, path, status: 403, body: CANCELED_SUBSCRIPTION_BODY }]);

      await run();

      expect(await screen.findByText(CANCELED_SUBSCRIPTION_TOAST)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
    },
  );

  it("sem conexão, a exclusão mostra a mensagem de rede no lugar da genérica", async () => {
    rejectFetchAsOffline();

    await deleteClient();

    expect(await screen.findByText(NETWORK_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível excluir o paciente.")).not.toBeInTheDocument();
  });

  it.each([
    {
      caso: "mostra o motivo do servidor",
      body: { code: "RESOURCE_CONFLICT", message: "CPF já cadastrado para Ana Lima." },
      mensagem: "CPF já cadastrado para Ana Lima.",
    },
    {
      caso: "sem motivo, avisa que o CPF já existe",
      body: { code: "RESOURCE_CONFLICT" },
      mensagem: "Já existe um paciente com este CPF.",
    },
    {
      caso: "com motivo vazio, avisa que o CPF já existe",
      body: { code: "RESOURCE_CONFLICT", message: "" },
      mensagem: "Já existe um paciente com este CPF.",
    },
  ])("no conflito do cadastro, $caso", async ({ body, mensagem }) => {
    mockFetch([{ method: "POST", path: CLIENTS_PATH, status: 409, body }]);

    await createClient();

    expect(await screen.findByText(mensagem)).toBeInTheDocument();
  });

  it("no conflito da edição sem motivo, avisa que o CPF já existe", async () => {
    mockFetch([{ method: "PUT", path: `${CLIENTS_PATH}/c1`, status: 409, body: { code: "RESOURCE_CONFLICT" } }]);

    await updateClient();

    expect(await screen.findByText("Já existe um paciente com este CPF.")).toBeInTheDocument();
  });
});
