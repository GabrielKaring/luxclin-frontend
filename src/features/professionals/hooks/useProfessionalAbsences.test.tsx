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
import type { AbsenceSchema } from "../schemas";
import {
  AbsenceConflictError,
  showAbsenceFieldErrors,
  useDeleteAbsence,
  useSaveAbsence,
} from "./useProfessionalAbsences";

const ABSENCES_PATH = "/api/proxy/api/v1/professionals/p1/absences";

const VACATION: AbsenceSchema = {
  all_day: true,
  start_date: "2026-11-10",
  end_date: "2026-11-12",
  start_time: "",
  end_time: "",
  reason: "Férias",
};

async function saveAbsence() {
  const { result } = renderHookWithToasts(() => useSaveAbsence("p1"));
  let failure: unknown;
  await act(() =>
    result.current.mutateAsync({ data: VACATION }).catch((error: unknown) => {
      failure = error;
    }),
  );
  return failure;
}

async function deleteAbsence() {
  const { result } = renderHookWithToasts(() => useDeleteAbsence("p1"));
  await act(() => result.current.mutateAsync("a1").catch(() => undefined));
}

function fieldErrorsOf(failure: unknown) {
  const setError = jest.fn();
  showAbsenceFieldErrors(failure, setError);
  return Object.fromEntries(setError.mock.calls.map(([field, { message }]) => [field, message]));
}

describe("ausências com a escrita recusada", () => {
  it.each([
    { acao: "o registro", method: "POST", path: ABSENCES_PATH, run: saveAbsence },
    { acao: "a exclusão", method: "DELETE", path: `${ABSENCES_PATH}/a1`, run: deleteAbsence },
  ])(
    "no 403 de assinatura cancelada, $acao mostra ao owner o motivo e o caminho para reativar",
    async ({ method, path, run }) => {
      mockFetch([{ method, path, status: 403, body: CANCELED_SUBSCRIPTION_BODY }]);

      await run();

      expect(await screen.findByText(CANCELED_SUBSCRIPTION_TOAST)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
    },
  );

  it("sem conexão, o registro mostra a mensagem de rede", async () => {
    rejectFetchAsOffline();

    await saveAbsence();

    expect(await screen.findByText(NETWORK_MESSAGE)).toBeInTheDocument();
  });

  it("no 422 com todos os erros em campos do formulário, leva cada um ao seu campo e não mostra toast", async () => {
    mockFetch([
      {
        method: "POST",
        path: ABSENCES_PATH,
        status: 422,
        body: {
          code: "VALIDATION_ERROR",
          details: { starts_at: ["Início inválido."], ends_at: ["Fim antes do início."] },
        },
      },
    ]);

    const failure = await saveAbsence();
    await toastsSettled();

    expect(fieldErrorsOf(failure)).toEqual({ start_date: "Início inválido.", end_date: "Fim antes do início." });
    expect(screen.queryByText("Início inválido.")).not.toBeInTheDocument();
    expect(screen.queryByText("Erro ao salvar a ausência.")).not.toBeInTheDocument();
  });

  it("no 422 com erro fora dos campos do formulário, mostra esse erro em toast e mantém o do campo", async () => {
    mockFetch([
      {
        method: "POST",
        path: ABSENCES_PATH,
        status: 422,
        body: {
          code: "VALIDATION_ERROR",
          details: { reason: ["Motivo longo demais."], professional_id: ["Profissional inativo."] },
        },
      },
    ]);

    const failure = await saveAbsence();

    expect(await screen.findByText("Profissional inativo.")).toBeInTheDocument();
    expect(fieldErrorsOf(failure)).toEqual({ reason: "Motivo longo demais." });
  });

  it("no conflito com agendamentos, devolve a contagem e o início sem mostrar toast", async () => {
    mockFetch([
      {
        method: "POST",
        path: ABSENCES_PATH,
        status: 409,
        body: {
          code: "RESOURCE_CONFLICT",
          conflict: "appointments",
          appointments_count: 3,
          message: "Há agendamentos no período.",
        },
      },
    ]);

    const failure = await saveAbsence();
    await toastsSettled();

    expect(failure).toBeInstanceOf(AbsenceConflictError);
    expect(failure).toMatchObject({ appointmentsCount: 3, startDate: "2026-11-10" });
    expect(screen.queryByText("Há agendamentos no período.")).not.toBeInTheDocument();
  });
});
