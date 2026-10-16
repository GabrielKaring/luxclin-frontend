import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch, type FakeRoute } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { BookingFlow } from "./BookingFlow";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

const NEUTRAL = "Portal indisponível no momento. Fale com a clínica.";

const PLAN_DATA = /plano|client_portal/i;

const PROCEDURES_PATH = "/api/proxy/api/v1/portal/procedures";
const AVAILABILITY_PATH = "/api/proxy/api/v1/portal/availability";
const APPOINTMENTS_PATH = "/api/proxy/api/v1/portal/appointments";

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "client_portal",
  required_plan: "profissional",
};

const CLINIC_ACCESS_BLOCKED_BODY = {
  error: true,
  code: "CLINIC_ACCESS_BLOCKED",
  message: NEUTRAL,
  status: "blocked",
};

const PROCEDURES = {
  data: [{ id: "proc-1", name: "Limpeza de pele", description: null, duration_minutes: 60, price: "150.00" }],
};

const SLOTS = {
  data: [{ starts_at: "2030-03-04T13:00:00Z", professional: { id: "prof-1", name: "Marta Ribeiro" } }],
};

const PROCEDURES_OK: FakeRoute = { path: PROCEDURES_PATH, body: PROCEDURES };
const SLOTS_OK: FakeRoute = { path: AVAILABILITY_PATH, body: SLOTS };

async function pickProcedure() {
  await userEvent.click(await screen.findByRole("button", { name: /Limpeza de pele/ }));
}

async function pickSlotAndConfirm() {
  await pickProcedure();
  const slots = await screen.findByRole("list", { name: "Horários disponíveis" });
  await userEvent.click(within(slots).getByRole("button"));
  await userEvent.click(screen.getByRole("button", { name: "Confirmar agendamento" }));
}

describe("BookingFlow com o portal indisponível", () => {
  it.each([
    { etapa: "lista de procedimentos", routes: [{ path: PROCEDURES_PATH, status: 403, body: PLAN_UPGRADE_BODY }], reach: async () => {} },
    { etapa: "lista de horários", routes: [PROCEDURES_OK, { path: AVAILABILITY_PATH, status: 403, body: CLINIC_ACCESS_BLOCKED_BODY }], reach: pickProcedure },
    { etapa: "confirmação do agendamento", routes: [PROCEDURES_OK, SLOTS_OK, { method: "POST", path: APPOINTMENTS_PATH, status: 403, body: PLAN_UPGRADE_BODY }], reach: pickSlotAndConfirm },
  ])("na $etapa mostra a mensagem neutra e nenhum dado de plano", async ({ routes, reach }) => {
    mockFetch(routes);

    const { container } = renderWithProviders(<BookingFlow />);
    await reach();

    expect(await screen.findByText(NEUTRAL)).toBeInTheDocument();
    expect(container).not.toHaveTextContent(PLAN_DATA);
  });
});
