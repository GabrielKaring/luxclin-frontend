import { expect, test, type APIRequestContext, type APIResponse } from "@playwright/test";
import { accessTokenFor, IDS, PORTAL_NOW } from "./stub/fixtures";


const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;

const LIST_URL = `${STUB_URL}/api/v1/portal/appointments`;

const NOW = new Date(PORTAL_NOW).getTime();

type StubAppointment = {
  id: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  price: string | null;
  procedure?: unknown;
  professional?: unknown;
};

type StubPage = {
  data: {
    data: StubAppointment[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
  };
};

function asClient(request: APIRequestContext, url: string): Promise<APIResponse> {
  return request.get(url, {
    headers: { Authorization: `Bearer ${accessTokenFor("client")}` },
  });
}

async function idsOf(response: APIResponse): Promise<string[]> {
  const body = (await response.json()) as StubPage;
  return body.data.data.map((item) => item.id);
}

function cancelUrl(appointmentId: string): string {
  return `${STUB_URL}/api/v1/portal/appointments/${appointmentId}/cancel`;
}

function cancelAsClient(request: APIRequestContext, appointmentId: string): Promise<APIResponse> {
  return request.patch(cancelUrl(appointmentId), {
    headers: { Authorization: `Bearer ${accessTokenFor("client")}` },
  });
}

// ---------------------------------------------------------------------------
// Listagem — recorte por scope e formato do paginador
// ---------------------------------------------------------------------------

test.describe("lista de agendamentos do cliente", () => {
  test("cada recorte traz os agendamentos do lado certo do agora, na ordem que a tela usa", async ({
    request,
  }) => {
    const upcoming = await asClient(request, `${LIST_URL}?scope=upcoming`);
    expect(upcoming.status()).toBe(200);
    // O que ainda vai acontecer, do mais próximo para o mais distante.
    expect.soft(await idsOf(upcoming)).toEqual([IDS.portalSoon, IDS.portalUpcoming]);

    const past = await asClient(request, `${LIST_URL}?scope=past`);
    expect.soft(past.status()).toBe(200);
    // O histórico começa pelo atendimento mais recente.
    expect.soft(await idsOf(past)).toEqual([IDS.portalPast, IDS.portalCancelled]);

    const all = await asClient(request, LIST_URL);
    expect.soft(all.status()).toBe(200);
    expect
      .soft(await idsOf(all))
      .toEqual([IDS.portalUpcoming, IDS.portalSoon, IDS.portalPast, IDS.portalCancelled]);
  });

  test("nenhum agendamento futuro cai no passado, nem o contrário", async ({ request }) => {
    const upcoming = (await (await asClient(request, `${LIST_URL}?scope=upcoming`)).json()) as StubPage;
    const past = (await (await asClient(request, `${LIST_URL}?scope=past`)).json()) as StubPage;

    for (const item of upcoming.data.data) {
      expect.soft(new Date(item.starts_at).getTime(), item.id).toBeGreaterThanOrEqual(NOW);
    }
    for (const item of past.data.data) {
      expect.soft(new Date(item.starts_at).getTime(), item.id).toBeLessThan(NOW);
    }
  });

  test("o agendamento chega com os campos que o portal exibe e nenhum dado interno", async ({
    request,
  }) => {
    const body = (await (await asClient(request, `${LIST_URL}?scope=upcoming`)).json()) as StubPage;
    const appointment = body.data.data.find((item) => item.id === IDS.portalUpcoming);

    expect(appointment).toBeDefined();
    expect.soft(appointment).toMatchObject({
      status: "confirmed",
      starts_at: "2026-08-25T14:00:00-03:00",
      ends_at: "2026-08-25T15:00:00-03:00",
      price: "150.00",
      procedure: { id: IDS.procedure, name: "Limpeza de Pele" },
      professional: { id: IDS.professional, name: "Dra. E2E" },
    });
    // Sala, equipamento, observação interna e prontuário não são do cliente.
    for (const forbidden of ["room", "equipment", "notes", "review_reason", "client"]) {
      expect.soft(appointment, forbidden).not.toHaveProperty(forbidden);
    }
  });

  test("a paginação vem dentro de data, com a fatia e o total da coleção inteira", async ({
    request,
  }) => {
    const first = (await (await asClient(request, `${LIST_URL}?per_page=2`)).json()) as StubPage;

    expect.soft(first.data.current_page).toBe(1);
    expect.soft(first.data.last_page).toBe(2);
    expect.soft(first.data.total).toBe(4);
    expect.soft(first.data.data.map((item) => item.id)).toEqual([
      IDS.portalUpcoming,
      IDS.portalSoon,
    ]);

    const second = (await (
      await asClient(request, `${LIST_URL}?per_page=2&page=2`)
    ).json()) as StubPage;

    expect.soft(second.data.current_page).toBe(2);
    expect.soft(second.data.total).toBe(4);
    expect.soft(second.data.data.map((item) => item.id)).toEqual([
      IDS.portalPast,
      IDS.portalCancelled,
    ]);

    // Página além da última não é erro: é uma fatia vazia.
    const beyond = (await (
      await asClient(request, `${LIST_URL}?per_page=2&page=3`)
    ).json()) as StubPage;
    expect.soft(beyond.data.data).toEqual([]);
    expect.soft(beyond.data.total).toBe(4);
  });
});

// ---------------------------------------------------------------------------
// Listagem — recorte por status
// ---------------------------------------------------------------------------

test.describe("filtro por status na lista", () => {
  test("cada status traz só os agendamentos naquele estado", async ({ request }) => {
    const completed = await asClient(request, `${LIST_URL}?status=completed`);
    expect(completed.status()).toBe(200);
    expect.soft(await idsOf(completed)).toEqual([IDS.portalPast]);

    const cancelled = await asClient(request, `${LIST_URL}?status=cancelled`);
    expect.soft(cancelled.status()).toBe(200);
    expect.soft(await idsOf(cancelled)).toEqual([IDS.portalCancelled]);

    const noShow = await asClient(request, `${LIST_URL}?status=no_show`);
    expect.soft(noShow.status()).toBe(200);
    expect.soft(await idsOf(noShow)).toEqual([]);
    expect.soft((await noShow.json()).data.total).toBe(0);
  });

  test("status e scope recortam por eixos diferentes e se combinam", async ({ request }) => {
    const realizados = await asClient(request, `${LIST_URL}?scope=past&status=completed`);
    expect(realizados.status()).toBe(200);
    expect.soft(await idsOf(realizados)).toEqual([IDS.portalPast]);

    const passado = await asClient(request, `${LIST_URL}?scope=past`);
    expect.soft(await idsOf(passado)).toEqual([IDS.portalPast, IDS.portalCancelled]);

    const futurosRealizados = await asClient(
      request,
      `${LIST_URL}?scope=upcoming&status=completed`,
    );
    expect.soft(futurosRealizados.status()).toBe(200);
    expect.soft(await idsOf(futurosRealizados)).toEqual([]);

    const marcado = await asClient(request, `${LIST_URL}?scope=upcoming&status=pending`);
    expect.soft(await idsOf(marcado)).toEqual([IDS.portalSoon]);
  });

  test("a paginação conta a coleção já filtrada, não a coleção inteira", async ({ request }) => {
    const body = (await (
      await asClient(request, `${LIST_URL}?status=completed&per_page=2`)
    ).json()) as StubPage;

    expect.soft(body.data.total).toBe(1);
    expect.soft(body.data.last_page).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Listagem — recorte por procedimento
// ---------------------------------------------------------------------------

test.describe("filtro por procedimento na lista", () => {
  test("procedure_id devolve só os agendamentos daquele procedimento", async ({ request }) => {
    const limpeza = await asClient(request, `${LIST_URL}?procedure_id=${IDS.procedure}`);
    expect(limpeza.status()).toBe(200);
    expect
      .soft(await idsOf(limpeza))
      .toEqual([IDS.portalUpcoming, IDS.portalPast, IDS.portalCancelled]);

    const massagem = await asClient(request, `${LIST_URL}?procedure_id=${IDS.procedureSecond}`);
    expect.soft(massagem.status()).toBe(200);
    expect.soft(await idsOf(massagem)).toEqual([IDS.portalSoon]);

    const body = (await limpeza.json()) as StubPage;
    for (const item of body.data.data) {
      expect.soft(item).toMatchObject({ procedure: { id: IDS.procedure } });
    }
  });

  test("procedure_id se combina com scope e status em vez de substituí-los", async ({
    request,
  }) => {
    const futuros = await asClient(
      request,
      `${LIST_URL}?scope=upcoming&procedure_id=${IDS.procedure}`,
    );
    expect(futuros.status()).toBe(200);
    expect.soft(await idsOf(futuros)).toEqual([IDS.portalUpcoming]);

    const passados = await asClient(request, `${LIST_URL}?scope=past&procedure_id=${IDS.procedure}`);
    expect.soft(await idsOf(passados)).toEqual([IDS.portalPast, IDS.portalCancelled]);

    const realizados = await asClient(
      request,
      `${LIST_URL}?scope=past&status=completed&procedure_id=${IDS.procedure}&per_page=1`,
    );
    const realizadosBody = (await realizados.json()) as StubPage;
    expect.soft(realizadosBody.data.data.map((item) => item.id)).toEqual([IDS.portalPast]);
    expect.soft(realizadosBody.data.total).toBe(1);

    const semRealizado = await asClient(
      request,
      `${LIST_URL}?scope=past&status=completed&procedure_id=${IDS.procedureSecond}&per_page=1`,
    );
    expect.soft(semRealizado.status()).toBe(200);
    expect.soft(await idsOf(semRealizado)).toEqual([]);
    expect.soft(((await semRealizado.json()) as StubPage).data.total).toBe(0);

    const futuroDaMassagem = await asClient(
      request,
      `${LIST_URL}?scope=upcoming&procedure_id=${IDS.procedureSecond}`,
    );
    expect.soft(await idsOf(futuroDaMassagem)).toEqual([IDS.portalSoon]);
  });

  test("a paginação conta a coleção já recortada pelo procedimento", async ({ request }) => {
    const body = (await (
      await asClient(request, `${LIST_URL}?procedure_id=${IDS.procedure}&per_page=2`)
    ).json()) as StubPage;

    expect.soft(body.data.total).toBe(3);
    expect.soft(body.data.last_page).toBe(2);
    expect.soft(body.data.data.map((item) => item.id)).toEqual([
      IDS.portalUpcoming,
      IDS.portalPast,
    ]);
  });

  test("procedure_id fora do padrão de uuid é recusado apontando o campo", async ({ request }) => {
    const response = await asClient(request, `${LIST_URL}?procedure_id=nao-e-uuid`);

    expect(response.status()).toBe(422);
    const body = await response.json();
    expect.soft(body.code).toBe("VALIDATION_ERROR");
    expect.soft(body.details).toHaveProperty("procedure_id");
    expect.soft(body.details).not.toHaveProperty("scope");
  });

  test("procedimento de fora da clínica é recusado, não devolve lista vazia", async ({
    request,
  }) => {
    const response = await asClient(
      request,
      `${LIST_URL}?procedure_id=00000000-0000-4000-8000-0000000000ff`,
    );

    expect(response.status()).toBe(422);
    const body = await response.json();
    expect.soft(body.code).toBe("VALIDATION_ERROR");
    expect.soft(body.details).toHaveProperty("procedure_id");
  });
});

// ---------------------------------------------------------------------------
// Listagem — parâmetros recusados
// ---------------------------------------------------------------------------

test.describe("parâmetros inválidos na lista", () => {
  test("todo status do enum do backend é aceito", async ({ request }) => {
    for (const status of [
      "pending",
      "confirmed",
      "in_progress",
      "completed",
      "cancelled",
      "no_show",
    ]) {
      const response = await asClient(request, `${LIST_URL}?status=${status}`);
      expect.soft(response.status(), status).toBe(200);
    }
  });

  for (const status of ["scheduled", "COMPLETED", "done", "no-show"]) {
    test(`status=${status} é recusado apontando o campo`, async ({ request }) => {
      const response = await asClient(request, `${LIST_URL}?status=${status}`);

      expect(response.status()).toBe(422);
      const body = await response.json();
      expect.soft(body.code).toBe("VALIDATION_ERROR");
      expect.soft(body.details).toHaveProperty("status");
      expect.soft(body.details).not.toHaveProperty("scope");
    });
  }

  test("scope fora do enum é recusado apontando o campo", async ({ request }) => {
    const response = await asClient(request, `${LIST_URL}?scope=amanha`);

    expect(response.status()).toBe(422);
    const body = await response.json();
    expect.soft(body.code).toBe("VALIDATION_ERROR");
    expect.soft(body.details).toHaveProperty("scope");
    expect.soft(body.details).not.toHaveProperty("per_page");
  });

  for (const perPage of ["0", "abc", "51", "-3", "2.5"]) {
    test(`per_page=${perPage} é recusado apontando o campo`, async ({ request }) => {
      const response = await asClient(request, `${LIST_URL}?per_page=${perPage}`);

      expect(response.status()).toBe(422);
      const body = await response.json();
      expect.soft(body.code).toBe("VALIDATION_ERROR");
      expect.soft(body.details).toHaveProperty("per_page");
    });
  }

  test("os limites da faixa de per_page continuam aceitos", async ({ request }) => {
    const min = await asClient(request, `${LIST_URL}?per_page=1`);
    expect.soft(min.status()).toBe(200);
    expect.soft((await min.json()).data.data).toHaveLength(1);

    const max = await asClient(request, `${LIST_URL}?per_page=50`);
    expect.soft(max.status()).toBe(200);
    expect.soft((await max.json()).data.data).toHaveLength(4);
  });
});

// ---------------------------------------------------------------------------
// Gating — a rota é do cliente, e só dele
// ---------------------------------------------------------------------------

test.describe("acesso à área do cliente", () => {
  test("sem token a lista e o cancelamento respondem não autenticado", async ({ request }) => {
    const list = await request.get(LIST_URL);
    expect.soft(list.status()).toBe(401);
    expect.soft((await list.json()).code).toBe("UNAUTHENTICATED");

    const cancel = await request.patch(cancelUrl(IDS.portalUpcoming));
    expect.soft(cancel.status()).toBe(401);
    expect.soft((await cancel.json()).code).toBe("UNAUTHENTICATED");
  });

  for (const role of ["admin", "owner", "professional", "receptionist"] as const) {
    test(`${role} não alcança os agendamentos do cliente`, async ({ request }) => {
      const headers = { Authorization: `Bearer ${accessTokenFor(role)}` };

      const list = await request.get(LIST_URL, { headers });
      expect.soft(list.status()).toBe(403);
      expect.soft((await list.json()).code).toBe("FORBIDDEN");

      const cancel = await request.patch(cancelUrl(IDS.portalUpcoming), { headers });
      expect.soft(cancel.status()).toBe(403);
      expect.soft((await cancel.json()).code).toBe("FORBIDDEN");
    });
  }
});

// ---------------------------------------------------------------------------
// Cancelamento
// ---------------------------------------------------------------------------

test.describe("cancelamento pelo cliente", () => {
  test("agendamento aberto com mais de 24h volta cancelado e sem as relações", async ({
    request,
  }) => {
    const response = await cancelAsClient(request, IDS.portalUpcoming);

    expect(response.status()).toBe(200);
    const { data } = (await response.json()) as { data: StubAppointment };
    expect.soft(data).toMatchObject({
      id: IDS.portalUpcoming,
      status: "cancelled",
      starts_at: "2026-08-25T14:00:00-03:00",
      price: "150.00",
    });
    // O backend recarrega o agendamento sem `procedure`/`professional`, e o
    // resource omite o que não veio — a tela não pode contar com eles aqui.
    expect.soft(data).not.toHaveProperty("procedure");
    expect.soft(data).not.toHaveProperty("professional");
  });

  test("dentro da janela de 24h a recusa aponta o horário", async ({ request }) => {
    const response = await cancelAsClient(request, IDS.portalSoon);

    expect(response.status()).toBe(422);
    const body = await response.json();
    expect.soft(body.code).toBe("VALIDATION_ERROR");
    expect.soft(body.details.starts_at?.[0]).toContain("24h");
    expect.soft(body.details).not.toHaveProperty("status");
  });

  test("agendamento já realizado ou já cancelado a recusa aponta o status", async ({ request }) => {
    const done = await cancelAsClient(request, IDS.portalPast);
    expect.soft(done.status()).toBe(422);
    const doneBody = await done.json();
    expect.soft(doneBody.code).toBe("VALIDATION_ERROR");
    expect.soft(doneBody.details).toHaveProperty("status");
    expect.soft(doneBody.details).not.toHaveProperty("starts_at");

    const cancelled = await cancelAsClient(request, IDS.portalCancelled);
    expect.soft(cancelled.status()).toBe(422);
    expect.soft((await cancelled.json()).details).toHaveProperty("status");
  });

  test("agendamento que não é do cliente não é encontrado", async ({ request }) => {
    // Id existente na agenda da clínica, mas fora da lista do cliente: o
    // backend busca pelo dono antes de qualquer regra, então é 404, não 403.
    const foreign = await cancelAsClient(request, IDS.appointment);
    expect.soft(foreign.status()).toBe(404);
    expect.soft((await foreign.json()).code).toBe("NOT_FOUND");

    const unknown = await cancelAsClient(request, "00000000-0000-4000-8000-0000000000ff");
    expect.soft(unknown.status()).toBe(404);
    expect.soft((await unknown.json()).code).toBe("NOT_FOUND");
  });
});
