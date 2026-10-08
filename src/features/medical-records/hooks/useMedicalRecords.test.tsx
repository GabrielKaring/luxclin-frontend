import { act, renderHook, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper } from "../../../../tests/support/render";
import { PatientNotFoundError } from "../lib/errors";
import type { MedicalRecordSchema } from "../schemas";
import { useFinalizeRecord, usePatientTimeline, useUpdateRecord } from "./useMedicalRecords";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const recordData = {} as MedicalRecordSchema;

beforeEach(() => {
  jest.clearAllMocks();
});

describe("useMedicalRecords", () => {
  it("pagina a linha do tempo pela meta e trata 404 como paciente inexistente sem tentar de novo", async () => {
    const calls = mockFetch([
      {
        path: "/clients/p1/timeline?per_page=20&page=1",
        body: { data: [{ id: "e1" }], meta: { current_page: 1, last_page: 2, total: 2 } },
      },
      {
        path: "/clients/p1/timeline?per_page=20&page=2",
        body: { data: [{ id: "e2" }], meta: { current_page: 2, last_page: 2, total: 2 } },
      },
      { path: "/clients/p404/timeline", status: 404 },
    ]);
    const wrapper = queryWrapper(createTestQueryClient());

    const timeline = renderHook(() => usePatientTimeline("p1"), { wrapper });
    await waitFor(() => expect(timeline.result.current.isSuccess).toBe(true));
    expect(timeline.result.current.hasNextPage).toBe(true);
    await act(() => timeline.result.current.fetchNextPage());

    await waitFor(() =>
      expect(timeline.result.current.data).toEqual({ entries: [{ id: "e1" }, { id: "e2" }], total: 2 }),
    );
    expect(timeline.result.current.hasNextPage).toBe(false);

    const missing = renderHook(() => usePatientTimeline("p404"), { wrapper });
    await waitFor(() => expect(missing.result.current.isError).toBe(true));

    expect(missing.result.current.error).toBeInstanceOf(PatientNotFoundError);
    expect(calls.filter((call) => call.url.includes("/clients/p404/"))).toHaveLength(1);
  });

  it("avisa que o prontuário finalizado pede adendo, salva em silêncio sem aviso e recusa prontuário ainda não criado sem chamar a API", async () => {
    const calls = mockFetch([
      { method: "PUT", path: "/records/finalized", status: 409, body: { code: "RESOURCE_CONFLICT", message: "Conflict" } },
      { method: "PUT", path: "/records/r1", body: { data: {} } },
    ]);
    const wrapper = queryWrapper(createTestQueryClient());

    const finalized = renderHook(() => useUpdateRecord("finalized"), { wrapper });
    await act(() => finalized.result.current.mutateAsync({ data: recordData }).catch(() => undefined));
    expect(toast.error).toHaveBeenLastCalledWith(
      "Este prontuário já foi finalizado; use um adendo para complementá-lo.",
    );

    const draft = renderHook(() => useUpdateRecord("r1"), { wrapper });
    await act(() => draft.result.current.mutateAsync({ data: recordData, silent: true }));
    expect(toast.success).not.toHaveBeenCalled();

    const notCreated = renderHook(() => useUpdateRecord(""), { wrapper });
    const callsBefore = calls.length;
    await act(() => notCreated.result.current.mutateAsync({ data: recordData }).catch(() => undefined));
    expect(toast.error).toHaveBeenLastCalledWith("Prontuário ainda não criado.");
    expect(calls).toHaveLength(callsBefore);
  });

  it("ao finalizar, marca como desatualizados a linha do tempo, a agenda, os atendimentos e o resumo do paciente", async () => {
    mockFetch([{ method: "POST", path: "/records/r1/finalize", body: { data: {} } }]);
    const client = createTestQueryClient();
    const keys = [
      ["timeline", "p1"],
      ["appointments", "2026-10-07"],
      ["client-appointments", "p1"],
      ["client-summary", "p1"],
    ];
    for (const key of keys) client.setQueryData(key, {});
    const { result } = renderHook(() => useFinalizeRecord(), { wrapper: queryWrapper(client) });

    await act(() => result.current.mutateAsync("r1"));

    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([true, true, true, true]);
  });
});
