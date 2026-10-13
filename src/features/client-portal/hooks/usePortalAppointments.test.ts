import { act, renderHook } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper } from "../../../../tests/support/render";
import { useCancelPortalAppointment } from "./usePortalAppointments";

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "client_portal",
  required_plan: "profissional",
};

describe("useCancelPortalAppointment", () => {
  it("cancelar com o portal fora do plano recusa com a mensagem neutra, sem dado de plano", async () => {
    mockFetch([
      {
        method: "PATCH",
        path: "/api/proxy/api/v1/portal/appointments/appt-1/cancel",
        status: 403,
        body: PLAN_UPGRADE_BODY,
      },
    ]);
    const { result } = renderHook(() => useCancelPortalAppointment(), {
      wrapper: queryWrapper(createTestQueryClient()),
    });

    let failure: unknown;
    await act(async () => {
      failure = await result.current.mutateAsync("appt-1").catch((error: unknown) => error);
    });

    expect((failure as Error).message).toBe("Portal indisponível no momento. Fale com a clínica.");
  });
});
