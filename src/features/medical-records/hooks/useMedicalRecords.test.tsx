import { act, renderHook, waitFor } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper } from "../../../../tests/support/render";
import { PatientNotFoundError } from "../lib/errors";
import { useFinalizeRecord, usePatientTimeline } from "./useMedicalRecords";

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

  it("ao finalizar, marca como desatualizados a linha do tempo, a agenda, os atendimentos, o resumo do paciente e o painel da profissional", async () => {
    mockFetch([{ method: "POST", path: "/records/r1/finalize", body: { data: {} } }]);
    const client = createTestQueryClient();
    const keys = [
      ["timeline", "p1"],
      ["appointments", "2026-10-07"],
      ["client-appointments", "p1"],
      ["client-summary", "p1"],
      ["professional-dashboard"],
    ];
    for (const key of keys) client.setQueryData(key, {});
    const { result } = renderHook(() => useFinalizeRecord(), { wrapper: queryWrapper(client) });

    await act(() => result.current.mutateAsync("r1"));

    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([true, true, true, true, true]);
  });

  const FINALIZED_RECORD = {
    id: "r1",
    appointment_id: "a1",
    client_id: "c1",
    professional_id: "p1",
    notes: "Evolução do atendimento.",
    skin_observations: [],
    applied_products: [],
    status: "finalized",
    finalized_at: "2026-10-26T21:00:00Z",
    photos: [],
    addenda: [],
    created_at: "2026-10-26T20:05:00Z",
    updated_at: "2026-10-26T21:00:00Z",
  };

  it.each([
    { caso: "sem comissão", commission: null },
    { caso: "com comissão e valor", commission: { professional: { id: "p1", name: "Ana Lima" }, amount: "150.00" } },
    { caso: "com comissão sem valor", commission: { professional: { id: "p1", name: "Ana Lima" }, amount: null } },
  ])("ao finalizar com a resposta $caso, entrega o prontuário finalizado com os campos de sempre", async ({ commission }) => {
    mockFetch([{ method: "POST", path: "/api/proxy/api/v1/records/r1/finalize", body: { data: { ...FINALIZED_RECORD, commission } } }]);
    const { result } = renderHook(() => useFinalizeRecord(), { wrapper: queryWrapper(createTestQueryClient()) });

    const record = await act(() => result.current.mutateAsync("r1"));

    expect(record).toMatchObject(FINALIZED_RECORD);
  });
});
