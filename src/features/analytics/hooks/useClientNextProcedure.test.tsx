import { renderHook, waitFor } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper } from "../../../../tests/support/render";
import { useClientNextProcedure } from "./useClientNextProcedure";

const CLIENT_ID = "01900000-0000-7000-8000-000000000010";

describe("useClientNextProcedure", () => {
  it("só consulta com o paciente escolhido, e então devolve a resposta dele normalizada", async () => {
    const calls = mockFetch([
      {
        path: `/api/v1/analytics/next-procedure/clients/${CLIENT_ID}`,
        body: {
          data: {
            client_id: CLIENT_ID,
            feature_date: "2026-09-27",
            feature_version: "v3",
            model_version: "age-band-sequence-0.3.0",
            age_band: "25-34",
            missing_age: false,
            below_minimum_age: false,
            low_confidence: false,
            last_procedure: null,
            suggestions: [],
          },
        },
      },
    ]);
    const { result, rerender } = renderHook(({ id }) => useClientNextProcedure(id), {
      initialProps: { id: null as string | null },
      wrapper: queryWrapper(createTestQueryClient()),
    });

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toHaveLength(0);
    expect(result.current.fetchStatus).toBe("idle");

    rerender({ id: CLIENT_ID });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({ client_id: CLIENT_ID, last_procedure: null, suggestions: [] });
    expect(calls).toHaveLength(1);
  });
});
