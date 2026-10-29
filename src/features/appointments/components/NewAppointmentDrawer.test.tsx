import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { mockFetch, type FakeRoute } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { NewAppointmentDrawer, type AppointmentPrefill } from "./NewAppointmentDrawer";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const prefill = {
  date: "2026-10-07",
  time: "15:00",
  professionalId: "p1",
  patientId: "c1",
  patientName: "Ana Lima",
  procedureId: "x1",
  procedureName: "Limpeza de pele",
};

const nextFreeSlot = "2026-10-08T19:30:00Z";

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-10-07T12:00:00Z"), advanceTimers: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("NewAppointmentDrawer", () => {
  function serveEmptyLookups() {
    mockFetch([
      { path: "/api/v1/appointments/availability?", body: { data: [] } },
      { path: "/api/v1/procedures/x1/professionals", body: { data: [] } },
      { path: "/api/v1/procedures/x1/rooms", body: { data: [] } },
      { path: "/api/v1/clients?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
      { path: "/api/v1/procedures?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
    ]);
  }

  it("Esc dentro do painel de busca fecha só o painel e devolve o foco ao campo, sem fechar o drawer", async () => {
    serveEmptyLookups();
    const onOpenChange = jest.fn();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<NewAppointmentDrawer open onOpenChange={onOpenChange} prefill={prefill} />);

    const patient = await screen.findByRole("button", { name: "Paciente *" });
    await user.click(patient);
    expect(screen.getByRole("searchbox", { name: "Buscar paciente" })).toHaveFocus();
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("searchbox", { name: "Buscar paciente" })).not.toBeInTheDocument();
    expect(patient).toHaveFocus();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("Esc fora do painel de busca fecha o drawer", async () => {
    serveEmptyLookups();
    const onOpenChange = jest.fn();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<NewAppointmentDrawer open onOpenChange={onOpenChange} prefill={prefill} />);

    await user.click(await screen.findByLabelText("Data *"));
    await user.keyboard("{Escape}");

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("Esc com o calendário aberto fecha só o calendário e devolve o foco ao campo Data, sem fechar o drawer", async () => {
    serveEmptyLookups();
    const onOpenChange = jest.fn();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<NewAppointmentDrawer open onOpenChange={onOpenChange} prefill={prefill} />);

    await user.click(await screen.findByRole("button", { name: "Abrir calendário" }));
    const grid = await screen.findByRole("grid");
    await waitFor(() => expect(within(grid).getByRole("button", { name: /\b7 de outubro de 2026/ })).toHaveFocus());
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Data *")).toHaveFocus();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("tocar fora do calendário aberto fecha só o calendário e devolve o foco ao campo Data, sem fechar o drawer", async () => {
    serveEmptyLookups();
    const onOpenChange = jest.fn();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<NewAppointmentDrawer open onOpenChange={onOpenChange} prefill={prefill} />);

    await user.click(await screen.findByRole("button", { name: "Abrir calendário" }));
    const grid = await screen.findByRole("grid");
    await waitFor(() => expect(within(grid).getByRole("button", { name: /\b7 de outubro de 2026/ })).toHaveFocus());
    fireEvent.pointerDown(screen.getByText("Novo agendamento"));

    await waitFor(() => expect(screen.queryByRole("grid")).not.toBeInTheDocument());
    expect(screen.getByLabelText("Data *")).toHaveFocus();
    expect(screen.getByText("Novo agendamento")).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("ao criar, os dias antes de hoje no fuso da clínica ficam desabilitados no calendário e hoje não", async () => {
    serveEmptyLookups();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

    await user.click(await screen.findByRole("button", { name: "Abrir calendário" }));
    const grid = await screen.findByRole("grid");

    expect(within(grid).getByRole("button", { name: /\b6 de outubro de 2026/ })).toBeDisabled();
    expect(within(grid).getByRole("button", { name: /\b7 de outubro de 2026/ })).toBeEnabled();
  });

  it("data digitada que não existe deixa o agendamento sem data e o envio acusa a data obrigatória", async () => {
    const calls = mockFetch([
      { path: "/api/v1/appointments/availability?", body: { data: [] } },
      { path: "/api/v1/procedures/x1/professionals", body: { data: [] } },
      { path: "/api/v1/procedures/x1/rooms", body: { data: [] } },
      { path: "/api/v1/clients?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
      { path: "/api/v1/procedures?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
    ]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

    const date = await screen.findByLabelText("Data *");
    await user.clear(date);
    await user.type(date, "31022026");
    await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));

    expect(await screen.findByText("Informe a data")).toBeInTheDocument();
    expect(calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("ao criar, data digitada antes de hoje avisa no campo e o envio não faz POST, e hoje é aceito e enviado", async () => {
    const calls = mockFetch([
      {
        method: "POST",
        path: "/api/v1/appointments",
        status: 201,
        body: { data: { id: "a1", client_id: "c1", professional_id: "p1", procedure_id: "x1", room_id: "r1", starts_at: "2026-10-07T18:00:00Z", ends_at: "2026-10-07T19:00:00Z", status: "scheduled" } },
      },
      { path: "date=2026-10-06", body: { data: ["2026-10-06T18:00:00Z"] } },
      { path: "/api/v1/appointments/availability?", body: { data: ["2026-10-07T18:00:00Z"] } },
      { path: "/api/v1/procedures/x1/professionals", body: { data: [{ id: "p1", name: "Dra. Bia" }] } },
      { path: "/api/v1/procedures/x1/rooms", body: { data: [{ id: "r1", name: "Sala 1" }] } },
      { path: "/api/v1/clients?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
      { path: "/api/v1/procedures?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
    ]);
    const onOpenChange = jest.fn();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<NewAppointmentDrawer open onOpenChange={onOpenChange} prefill={prefill} />);

    const roomSelect = await screen.findByRole("combobox", { name: "Sala *" });
    await waitFor(() => expect(roomSelect).toBeEnabled());
    await user.click(roomSelect);
    await user.click(await screen.findByRole("option", { name: "Sala 1" }));
    const date = screen.getByLabelText("Data *");
    await user.clear(date);
    await user.type(date, "06102026");
    await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));

    await waitFor(() => expect(date).toHaveFocus());
    expect(date).toHaveAccessibleDescription("Escolha hoje ou uma data futura.");
    expect(date).toHaveAttribute("aria-invalid", "true");
    expect(calls.some((call) => call.method === "POST")).toBe(false);

    await user.clear(date);
    await user.type(date, "07102026");
    await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));

    expect(screen.queryByText("Escolha hoje ou uma data futura.")).not.toBeInTheDocument();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(calls).toContainEqual({ method: "POST", url: "/api/proxy/api/v1/appointments" });
  });

  it("ao reagendar mostra paciente e procedimento do prefill pelo nome mesmo fora da página carregada", async () => {
    serveEmptyLookups();

    renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

    expect(await screen.findByRole("button", { name: "Paciente *" })).toHaveTextContent("Ana Lima");
    expect(screen.getByRole("button", { name: "Procedimento *" })).toHaveTextContent("Limpeza de pele");
  });

  it("no conflito de aparelho ao criar mostra o nome e o horário da reserva e o próximo horário livre preenche data e hora", async () => {
    const calls = mockFetch([
      {
        method: "POST",
        path: "/api/v1/appointments",
        status: 409,
        body: {
          error: true,
          code: "RESOURCE_CONFLICT",
          message: "Laser 1 está reservado das 15:00 às 16:00.",
          conflict: "equipment",
          resource: { id: "e1", name: "Laser 1", starts_at: "2026-10-07T18:00:00Z", ends_at: "2026-10-07T19:00:00Z" },
          suggestions: [nextFreeSlot],
        },
      },
      { path: "/api/v1/appointments/availability?", body: { data: ["2026-10-07T18:00:00Z", nextFreeSlot] } },
      { path: "/api/v1/procedures/x1/professionals", body: { data: [{ id: "p1", name: "Dra. Bia" }] } },
      { path: "/api/v1/procedures/x1/rooms", body: { data: [{ id: "r1", name: "Sala 1" }] } },
      { path: "/api/v1/clients?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
      { path: "/api/v1/procedures?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
    ]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

    const roomSelect = await screen.findByRole("combobox", { name: "Sala *" });
    await waitFor(() => expect(roomSelect).toBeEnabled());
    await user.click(roomSelect);
    await user.click(await screen.findByRole("option", { name: "Sala 1" }));
    await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));

    expect(await screen.findByText("Equipamento em uso neste horário")).toBeInTheDocument();
    expect(screen.getByText("Laser 1 está reservado das 15:00 às 16:00.")).toBeInTheDocument();
    expect(calls).toContainEqual({ method: "POST", url: "/api/proxy/api/v1/appointments" });
    expect(toast.error).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Selecionar horário 16:30" }));

    expect(screen.getByLabelText("Data *")).toHaveValue("08/10/2026");
    const slots = await screen.findByRole("group", { name: "Horário *" });
    expect(within(slots).getByRole("button", { name: "16:30" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByText("Laser 1 está reservado das 15:00 às 16:00.")).not.toBeInTheDocument();
  });

  describe("horário", () => {
    const emptyPage = { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } };

    function serveSlots(slotRoutes: FakeRoute[], extra: FakeRoute[] = []) {
      return mockFetch([
        ...extra,
        ...slotRoutes,
        { path: "/api/v1/procedures/x1/professionals", body: { data: [{ id: "p1", name: "Dra. Bia" }] } },
        { path: "/api/v1/procedures/x1/rooms", body: { data: [{ id: "r1", name: "Sala 1" }] } },
        { path: "/api/v1/clients?", body: emptyPage },
        { path: "/api/v1/procedures?", body: emptyPage },
      ]);
    }

    function slotGroup() {
      return screen.findByRole("group", { name: "Horário *" });
    }

    async function chooseRoom(user: ReturnType<typeof userEvent.setup>) {
      const roomSelect = await screen.findByRole("combobox", { name: "Sala *" });
      await waitFor(() => expect(roomSelect).toBeEnabled());
      await user.click(roomSelect);
      await user.click(await screen.findByRole("option", { name: "Sala 1" }));
    }

    it("os campos seguem a ordem paciente, procedimento, profissional, sala, data e horário", async () => {
      serveSlots([{ path: "/api/v1/appointments/availability?", body: { data: [] } }]);
      renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} />);

      await screen.findByRole("button", { name: "Paciente *" });
      const labels = screen
        .getAllByText(/^(Paciente|Procedimento|Profissional|Sala|Data|Horário) \*$/)
        .map((label) => label.textContent);

      expect(labels).toEqual(["Paciente *", "Procedimento *", "Profissional *", "Sala *", "Data *", "Horário *"]);
    });

    it("sem procedimento, profissional e data pede os campos que faltam e não oferece horário para digitar", async () => {
      const calls = serveSlots([{ path: "/api/v1/appointments/availability?", body: { data: [] } }]);
      renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} />);

      expect(
        await screen.findByText("Escolha procedimento, profissional e data para ver os horários livres."),
      ).toBeInTheDocument();
      expect(document.querySelector("input[type=time]")).toBeNull();
      expect(screen.queryByRole("group", { name: "Horário *" })).not.toBeInTheDocument();
      expect(calls.some((call) => call.url.includes("/availability?"))).toBe(false);
    });

    it("enquanto os horários carregam mostra o carregamento e, sem horário livre, sugere escolher outra data", async () => {
      serveSlots([{ path: "/api/v1/appointments/availability?", body: { data: [] } }]);
      const served = globalThis.fetch;
      let release!: () => void;
      const answer = new Promise<void>((resolve) => {
        release = resolve;
      });
      globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).includes("/availability?")) await answer;
        return served(input, init);
      }) as typeof fetch;
      renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

      expect(await screen.findByText("Carregando horários")).toBeInTheDocument();
      expect(screen.queryByText("Nenhum horário livre neste dia.")).not.toBeInTheDocument();

      act(() => release());

      expect(await screen.findByText("Nenhum horário livre neste dia.")).toBeInTheDocument();
      expect(screen.getByText("Escolha outra data para ver outros horários.")).toBeInTheDocument();
      expect(screen.queryByText("Carregando horários")).not.toBeInTheDocument();
    });

    it("quando os horários não carregam oferece nova tentativa que refaz a consulta e o horário digitado como alternativa", async () => {
      serveSlots([{ path: "/api/v1/appointments/availability?", status: 500, body: { message: "falhou" } }]);
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

      expect(await screen.findByText("Não foi possível carregar os horários.")).toBeInTheDocument();
      expect(screen.getByLabelText("Horário *")).toHaveAttribute("type", "time");

      serveSlots([{ path: "/api/v1/appointments/availability?", body: { data: ["2026-10-07T18:00:00Z"] } }]);
      await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

      expect(within(await slotGroup()).getByRole("button", { name: "15:00" })).toBeInTheDocument();
      expect(screen.queryByText("Não foi possível carregar os horários.")).not.toBeInTheDocument();
    });

    it("tocar num horário livre o seleciona e o agendamento é enviado nesse horário", async () => {
      serveSlots(
        [{ path: "/api/v1/appointments/availability?", body: { data: ["2026-10-07T18:00:00Z", "2026-10-07T19:30:00Z"] } }],
        [{ method: "POST", path: "/api/v1/appointments", status: 201, body: { data: { id: "a1" } } }],
      );
      const onOpenChange = jest.fn();
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithProviders(<NewAppointmentDrawer open onOpenChange={onOpenChange} prefill={prefill} />);

      await chooseRoom(user);
      const slots = await slotGroup();
      await user.click(within(slots).getByRole("button", { name: "16:30" }));

      expect(within(slots).getByRole("button", { name: "16:30" })).toHaveAttribute("aria-pressed", "true");
      expect(within(slots).getByRole("button", { name: "15:00" })).toHaveAttribute("aria-pressed", "false");

      await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));

      await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
      const posted = jest
        .mocked(globalThis.fetch)
        .mock.calls.filter(([, init]) => init?.method === "POST")
        .map(([, init]) => JSON.parse(String(init?.body)) as { starts_at: string });
      expect(posted.map((body) => new Date(body.starts_at).toISOString())).toEqual(["2026-10-07T19:30:00.000Z"]);
    });

    it("o horário vindo da agenda chega selecionado depois do carregamento e a grade anda pelas setas e seleciona com Enter", async () => {
      serveSlots([
        {
          path: "/api/v1/appointments/availability?",
          body: { data: ["2026-10-07T18:00:00Z", "2026-10-07T19:00:00Z", "2026-10-07T19:30:00Z"] },
        },
      ]);
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

      const slots = await slotGroup();
      const prefilled = within(slots).getByRole("button", { name: "15:00" });
      const next = within(slots).getByRole("button", { name: "16:00" });
      expect(prefilled).toHaveAttribute("aria-pressed", "true");
      expect(prefilled).toHaveAttribute("tabindex", "0");
      expect(next).toHaveAttribute("tabindex", "-1");

      act(() => prefilled.focus());
      await user.keyboard("{ArrowRight}");
      expect(next).toHaveFocus();
      await user.keyboard("{Enter}");

      expect(next).toHaveAttribute("aria-pressed", "true");
      expect(prefilled).toHaveAttribute("aria-pressed", "false");
    });

    it("depois de andar pelas setas, sair com Tab e voltar com Shift+Tab devolve o foco ao último horário focado", async () => {
      serveSlots([
        {
          path: "/api/v1/appointments/availability?",
          body: { data: ["2026-10-07T18:00:00Z", "2026-10-07T19:00:00Z", "2026-10-07T19:30:00Z"] },
        },
      ]);
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

      const slots = await slotGroup();
      const prefilled = within(slots).getByRole("button", { name: "15:00" });
      const next = within(slots).getByRole("button", { name: "16:00" });
      act(() => prefilled.focus());
      await user.keyboard("{ArrowRight}");

      expect(next).toHaveAttribute("tabindex", "0");
      expect(prefilled).toHaveAttribute("tabindex", "-1");

      await user.tab();
      expect(slots).not.toContainElement(document.activeElement as HTMLElement);
      await user.tab({ shift: true });

      expect(next).toHaveFocus();
      expect(prefilled).toHaveAttribute("aria-pressed", "true");
    });

    it("depois de criar com sucesso, reabrir o mesmo dia refaz a consulta e o horário agendado não aparece livre", async () => {
      let created = false;
      serveSlots(
        [
          {
            path: "/api/v1/appointments/availability?",
            body: () => ({ data: created ? ["2026-10-07T19:30:00Z"] : ["2026-10-07T18:00:00Z", "2026-10-07T19:30:00Z"] }),
          },
        ],
        [
          {
            method: "POST",
            path: "/api/v1/appointments",
            status: 201,
            body: () => {
              created = true;
              return { data: { id: "a1" } };
            },
          },
        ],
      );
      let reopen!: () => void;
      function ReopenableDrawer() {
        const [open, setOpen] = useState(true);
        reopen = () => setOpen(true);
        return <NewAppointmentDrawer open={open} onOpenChange={setOpen} prefill={prefill} />;
      }
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      const { client } = renderWithProviders(<ReopenableDrawer />);
      client.setDefaultOptions({ queries: { retry: false, staleTime: 60_000 } });

      await chooseRoom(user);
      expect(within(await slotGroup()).getByRole("button", { name: "15:00" })).toHaveAttribute("aria-pressed", "true");
      await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));
      await waitFor(() => expect(screen.queryByText("Novo agendamento")).not.toBeInTheDocument());

      act(() => reopen());

      const slots = await slotGroup();
      await waitFor(() => expect(within(slots).queryByRole("button", { name: "15:00" })).not.toBeInTheDocument());
      expect(within(slots).getByRole("button", { name: "16:30" })).toBeInTheDocument();
    });

    it("trocar a data limpa o horário que não está livre no novo dia e o envio acusa o horário obrigatório", async () => {
      const calls = serveSlots([
        { path: "date=2026-10-08", body: { data: ["2026-10-08T19:30:00Z"] } },
        { path: "/api/v1/appointments/availability?", body: { data: ["2026-10-07T18:00:00Z"] } },
      ]);
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

      expect(within(await slotGroup()).getByRole("button", { name: "15:00" })).toHaveAttribute("aria-pressed", "true");

      const date = screen.getByLabelText("Data *");
      await user.clear(date);
      await user.type(date, "08102026");
      expect(await screen.findByRole("button", { name: "16:30" })).toHaveAttribute("aria-pressed", "false");
      await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));

      expect(await screen.findByText("Informe o horário")).toBeInTheDocument();
      expect(calls.some((call) => call.method === "POST")).toBe(false);
    });

    it("no conflito ao criar a grade é recarregada e o horário que ficou ocupado sai da lista", async () => {
      let conflicted = false;
      serveSlots(
        [
          {
            path: "/api/v1/appointments/availability?",
            body: () => ({
              data: conflicted ? ["2026-10-07T19:30:00Z"] : ["2026-10-07T18:00:00Z", "2026-10-07T19:30:00Z"],
            }),
          },
        ],
        [
          {
            method: "POST",
            path: "/api/v1/appointments",
            status: 409,
            body: () => {
              conflicted = true;
              return { error: true, code: "RESOURCE_CONFLICT", conflict: "room", message: "Sala ocupada.", suggestions: [] };
            },
          },
        ],
      );
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

      await chooseRoom(user);
      const slots = await slotGroup();
      expect(within(slots).getByRole("button", { name: "15:00" })).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));

      expect(await screen.findByText("Sala ocupada.")).toBeInTheDocument();
      await waitFor(() => expect(within(slots).queryByRole("button", { name: "15:00" })).not.toBeInTheDocument());
      expect(within(slots).getByRole("button", { name: "16:30" })).toBeInTheDocument();
    });
  });

  describe("reaberta com o conteúdo anterior ainda montado pela animação de saída", () => {
    let exitAnimation: HTMLStyleElement;
    let show: (state: { open: boolean; prefill?: AppointmentPrefill }) => void;

    function ReopenableDrawer() {
      const [state, setState] = useState<{ open: boolean; prefill?: AppointmentPrefill }>({ open: true, prefill });
      show = setState;
      return <NewAppointmentDrawer open={state.open} onOpenChange={jest.fn()} prefill={state.prefill} />;
    }

    async function openWithPrefillTypeNotesAndClose() {
      serveEmptyLookups();
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithProviders(<ReopenableDrawer />);
      await user.type(await screen.findByLabelText("Observações"), "Paciente pediu horário cedo");
      act(() => show({ open: false, prefill }));
      expect(screen.getByLabelText("Data *")).toHaveValue("07/10/2026");
    }

    beforeEach(() => {
      exitAnimation = document.createElement("style");
      exitAnimation.textContent = "[data-state=closed] { animation-name: sheet-out; }";
      document.head.appendChild(exitAnimation);
    });

    afterEach(() => {
      exitAnimation.remove();
    });

    it("com outro prefill mostra só o prefill novo, sem observações nem paciente da abertura anterior", async () => {
      await openWithPrefillTypeNotesAndClose();

      act(() => show({ open: true, prefill: { date: "2026-10-20", time: "09:00" } }));

      await waitFor(() => expect(screen.getByLabelText("Data *")).toHaveValue("20/10/2026"));
      expect(screen.getByLabelText("Observações")).toHaveValue("");
      expect(screen.getByRole("button", { name: "Paciente *" })).not.toHaveTextContent("Ana Lima");
      expect(screen.getByRole("button", { name: "Procedimento *" })).not.toHaveTextContent("Limpeza de pele");
    });

    it("sem prefill mostra data e observações vazias", async () => {
      await openWithPrefillTypeNotesAndClose();

      act(() => show({ open: true }));

      await waitFor(() => expect(screen.getByLabelText("Data *")).toHaveValue(""));
      expect(screen.getByLabelText("Observações")).toHaveValue("");
      expect(screen.getByRole("button", { name: "Paciente *" })).not.toHaveTextContent("Ana Lima");
    });

    it("com horário fora da lista já em cache, o horário é limpo e o envio acusa o horário obrigatório", async () => {
      const emptyPage = { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } };
      const calls = mockFetch([
        { path: "/api/v1/appointments/availability?", body: { data: ["2026-10-07T18:00:00Z"] } },
        { path: "/api/v1/procedures/x1/professionals", body: { data: [{ id: "p1", name: "Dra. Bia" }] } },
        { path: "/api/v1/procedures/x1/rooms", body: { data: [] } },
        { path: "/api/v1/clients?", body: emptyPage },
        { path: "/api/v1/procedures?", body: emptyPage },
      ]);
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithProviders(<ReopenableDrawer />);
      const slotGroup = () => screen.findByRole("group", { name: "Horário *" });

      expect(within(await slotGroup()).getByRole("button", { name: "15:00" })).toHaveAttribute("aria-pressed", "true");
      act(() => show({ open: false, prefill }));
      act(() => show({ open: true, prefill: { ...prefill, time: "14:00" } }));

      expect(within(await slotGroup()).getByRole("button", { name: "15:00" })).toHaveAttribute("aria-pressed", "false");
      await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));

      expect(await screen.findByText("Informe o horário")).toBeInTheDocument();
      expect(calls.filter((call) => call.url.includes("/availability?"))).toHaveLength(1);
      expect(calls.some((call) => call.method === "POST")).toBe(false);
    });
  });
});
