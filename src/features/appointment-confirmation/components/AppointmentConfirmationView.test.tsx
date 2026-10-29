import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeResponse, holdRequests, mockFetch, type FakeRoute } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { AppointmentConfirmationView } from "./AppointmentConfirmationView";

let query = "";
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(query),
}));

const PATH = "/api/proxy/api/v1/appointment-confirmation";
const TOKEN = "Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4zAb3dEf6hIj9kLm2nOp5qRs8tUv1wXy4z";

const LATE_EVENING_IN_MANAUS = {
  starts_at: "2026-11-05T00:30:00-03:00",
  timezone: "America/Manaus",
  clinic: { name: "Clínica Exemplo" },
};

function getConfirmation(status: "pending" | "confirmed"): FakeRoute {
  return { method: "GET", path: PATH, body: { data: { ...LATE_EVENING_IN_MANAUS, status } } };
}

function postConfirmation(alreadyConfirmed: boolean): FakeRoute {
  return {
    method: "POST",
    path: PATH,
    body: { data: { ...LATE_EVENING_IN_MANAUS, status: "confirmed", already_confirmed: alreadyConfirmed } },
  };
}

function apiError(method: "GET" | "POST", status: number, code: string, message: string): FakeRoute {
  return { method, path: PATH, status, body: { error: true, code, message } };
}

function requests(method: string) {
  return (globalThis.fetch as jest.Mock).mock.calls.filter(
    ([, init]: [string, RequestInit | undefined]) => (init?.method ?? "GET") === method,
  );
}

function summary() {
  return [...document.querySelectorAll("dt")].map((term) => [term.textContent, term.nextElementSibling?.textContent]);
}

beforeEach(() => {
  query = `token=${TOKEN}`;
});

describe("página pública de confirmação de presença, ao abrir o link", () => {
  it("com o atendimento pendente, mostra só a clínica, a data por extenso e a hora no fuso da clínica, e o botão de confirmar", async () => {
    const calls = mockFetch([getConfirmation("pending")]);

    renderWithProviders(<AppointmentConfirmationView />);

    expect(await screen.findByRole("button", { name: "Confirmar presença" })).toBeEnabled();
    expect(summary()).toEqual([
      ["Clínica", "Clínica Exemplo"],
      ["Data", "quarta-feira, 4 de novembro de 2026"],
      ["Horário", "23:30"],
    ]);
    expect(calls).toEqual([{ method: "GET", url: `${PATH}?token=${TOKEN}` }]);
  });

  it("com a presença já confirmada, avisa que já está confirmada e não oferece o botão", async () => {
    mockFetch([getConfirmation("confirmed")]);

    renderWithProviders(<AppointmentConfirmationView />);

    expect(await screen.findByRole("heading", { name: "Sua presença já está confirmada" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirmar presença" })).not.toBeInTheDocument();
  });
});

describe("página pública de confirmação de presença, ao confirmar", () => {
  it.each([
    { alreadyConfirmed: false, title: "Presença confirmada" },
    { alreadyConfirmed: true, title: "Sua presença já estava confirmada" },
  ])("envia o token no POST e, com already_confirmed $alreadyConfirmed, mostra $title sem erro", async ({ alreadyConfirmed, title }) => {
    mockFetch([getConfirmation("pending"), postConfirmation(alreadyConfirmed)]);
    const user = userEvent.setup();
    renderWithProviders(<AppointmentConfirmationView />);

    await user.click(await screen.findByRole("button", { name: "Confirmar presença" }));

    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(requests("POST").map(([, init]) => JSON.parse(init.body))).toEqual([{ token: TOKEN }]);
  });

  it("o segundo clique que chega antes de a tela travar o botão não envia outro POST, e o botão trava enquanto a confirmação não responde", async () => {
    mockFetch([getConfirmation("pending"), postConfirmation(false)]);
    holdRequests("POST");
    renderWithProviders(<AppointmentConfirmationView />);
    const button = await screen.findByRole("button", { name: "Confirmar presença" });

    act(() => {
      button.click();
      button.click();
    });

    expect(await screen.findByRole("button", { name: "Confirmando…" })).toBeDisabled();
    expect(requests("POST")).toHaveLength(1);
  });
});

describe("página pública de confirmação de presença, link que não serve mais", () => {
  it.each([
    {
      code: "CONFIRMATION_LINK_INVALID",
      route: apiError("GET", 422, "CONFIRMATION_LINK_INVALID", "Este link não é válido. Confira se abriu o endereço completo do e-mail ou fale com a clínica."),
      title: "Link inválido",
      message: "Este link não é válido. Confira se abriu o endereço completo do e-mail ou fale com a clínica.",
    },
    {
      code: "VALIDATION_ERROR",
      route: apiError("GET", 422, "VALIDATION_ERROR", "The token field must not be greater than 128 characters."),
      title: "Link inválido",
      message: "Este link não é válido. Confira se abriu o endereço completo do e-mail ou fale com a clínica.",
    },
    {
      code: "CONFIRMATION_APPOINTMENT_CANCELLED",
      route: apiError("GET", 422, "CONFIRMATION_APPOINTMENT_CANCELLED", "Este atendimento foi cancelado. Para remarcar, fale com a clínica."),
      title: "Atendimento cancelado",
      message: "Este atendimento foi cancelado. Para remarcar, fale com a clínica.",
    },
    {
      code: "CONFIRMATION_LINK_EXPIRED",
      route: apiError("POST", 422, "CONFIRMATION_LINK_EXPIRED", "Este link expirou."),
      title: "Este link expirou",
      message: "Este link expirou.",
    },
    {
      code: "CONFIRMATION_UNDER_REVIEW",
      route: apiError("GET", 422, "CONFIRMATION_UNDER_REVIEW", "Este horário precisa ser revisto pela clínica. Aguarde o contato dela."),
      title: "Horário em revisão",
      message: "Este horário precisa ser revisto pela clínica. Aguarde o contato dela.",
    },
    {
      code: "CONFIRMATION_UNDER_REVIEW",
      route: apiError("POST", 422, "CONFIRMATION_UNDER_REVIEW", "Este horário precisa ser revisto pela clínica. Aguarde o contato dela."),
      title: "Horário em revisão",
      message: "Este horário precisa ser revisto pela clínica. Aguarde o contato dela.",
    },
  ])("o $code no $route.method vira o estado final $title, com a mensagem e sem botão", async ({ route, title, message }) => {
    mockFetch([route, getConfirmation("pending")]);
    const user = userEvent.setup();
    renderWithProviders(<AppointmentConfirmationView />);

    if (route.method === "POST") await user.click(await screen.findByRole("button", { name: "Confirmar presença" }));

    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("o CONFIRMATION_UNDER_REVIEW sem mensagem do servidor mostra o texto padrão da revisão", async () => {
    mockFetch([apiError("GET", 422, "CONFIRMATION_UNDER_REVIEW", "   ")]);
    renderWithProviders(<AppointmentConfirmationView />);

    expect(await screen.findByRole("heading", { name: "Horário em revisão" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Este horário precisa ser revisto pela clínica. Aguarde o contato dela.",
    );
  });

  it("sem token na URL, mostra Link inválido sem chamar a API", async () => {
    query = "";
    const calls = mockFetch([getConfirmation("pending")]);

    renderWithProviders(<AppointmentConfirmationView />);

    expect(screen.getByRole("heading", { name: "Link inválido" })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls).toEqual([]);
  });

  it("no 429, mostra a espera do Retry-After com o Tentar de novo travado", async () => {
    mockFetch([
      { method: "GET", path: PATH, status: 429, headers: { "Retry-After": "90" }, body: { code: "TOO_MANY_REQUESTS" } },
    ]);

    renderWithProviders(<AppointmentConfirmationView />);

    expect(await screen.findByText("Você poderá tentar novamente em 1 minuto e 30 segundos.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeDisabled();
  });

  it("no 429, o primeiro quadro do erro já sai com o Tentar de novo travado e sem dizer que já pode tentar", async () => {
    mockFetch([
      { method: "GET", path: PATH, status: 429, headers: { "Retry-After": "90" }, body: { code: "TOO_MANY_REQUESTS" } },
    ]);
    const textsEverShown: string[] = [];
    const retryEnabledAtSomePoint: boolean[] = [];
    function collect(records: MutationRecord[]) {
      for (const record of records) {
        if (record.oldValue !== null && record.type === "characterData") textsEverShown.push(record.oldValue);
        record.removedNodes.forEach((node) => textsEverShown.push(node.textContent ?? ""));
        if (record.type === "attributes" && record.attributeName === "disabled" && record.oldValue === null) {
          retryEnabledAtSomePoint.push(true);
        }
      }
    }
    const observer = new MutationObserver(collect);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      characterDataOldValue: true,
      attributes: true,
      attributeOldValue: true,
    });

    renderWithProviders(<AppointmentConfirmationView />);

    expect(await screen.findByText("Você poderá tentar novamente em 1 minuto e 30 segundos.")).toBeInTheDocument();
    collect(observer.takeRecords());
    observer.disconnect();
    expect(textsEverShown.join(" | ")).not.toContain("Você já pode tentar novamente.");
    expect(retryEnabledAtSomePoint).toEqual([]);
  });

  describe("com o relógio controlado", () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it("no 429 que volta depois da espera, o Tentar de novo trava outra vez com a espera nova", async () => {
      const throttled = (retryAfter: string) =>
        fakeResponse(429, { code: "TOO_MANY_REQUESTS" }, { "Retry-After": retryAfter });
      globalThis.fetch = jest
        .fn()
        .mockResolvedValueOnce(throttled("5"))
        .mockResolvedValueOnce(throttled("90")) as typeof fetch;
      const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
      renderWithProviders(<AppointmentConfirmationView />);

      expect(await screen.findByText("Você poderá tentar novamente em 5 segundos.")).toBeInTheDocument();
      act(() => jest.advanceTimersByTime(5_000));
      const retry = screen.getByRole("button", { name: "Tentar de novo" });
      expect(retry).toBeEnabled();

      await user.click(retry);

      expect(await screen.findByText("Você poderá tentar novamente em 1 minuto e 30 segundos.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeDisabled();
      expect(globalThis.fetch).toHaveBeenCalledTimes(2);
    });
  });

  it("na falha de rede, mostra o aviso genérico e o Tentar de novo carrega o atendimento", async () => {
    mockFetch([getConfirmation("pending")]);
    const answered = globalThis.fetch;
    let offline = true;
    globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) =>
      offline ? Promise.reject(new TypeError("Failed to fetch")) : answered(input, init),
    ) as typeof fetch;
    const user = userEvent.setup();
    renderWithProviders(<AppointmentConfirmationView />);

    expect(await screen.findByText(/Não foi possível falar com o servidor agora/)).toBeInTheDocument();
    offline = false;
    await user.click(screen.getByRole("button", { name: "Tentar de novo" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Confirmar presença" })).toBeEnabled());
  });
});
