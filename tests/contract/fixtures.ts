import { CLINIC_ID, IDS, refreshTokenFor, USERS } from "../e2e/stub/fixtures";

export type FixtureName =
  | "clinic"
  | "client"
  | "clientEmail"
  | "newEmail"
  | "refreshToken"
  | "professional"
  | "procedure"
  | "room"
  | "newCpf"
  | "newName"
  | "newUserEmail"
  | "freeSlot"
  | "rescheduleSlot"
  | "appointmentToReschedule"
  | "appointmentToConfirm"
  | "appointmentToCheckIn"
  | "appointmentToCancel"
  | "openAppointmentForRecord"
  | "recordToUpdate"
  | "recordToFinalize"
  | "upcomingAppointment"
  | "openAppointment"
  | "recordedAppointment"
  | "finalizedAppointment"
  | "draftRecord"
  | "finalizedRecord";

export type Fixtures = Readonly<Record<FixtureName, string>>;

export type Credential = { readonly email: string; readonly password: string };

export type Provisioned = {
  readonly fixtures: Fixtures;
  readonly client: Credential;
};

export const STUB_FIXTURES: Fixtures = {
  clinic: CLINIC_ID,
  client: IDS.client,
  clientEmail: USERS.client.email,
  newEmail: "titular-novo@luxclin.dev",
  refreshToken: refreshTokenFor("client"),
  professional: IDS.professional,
  procedure: IDS.procedure,
  room: IDS.room,
  newCpf: "529.982.247-25",
  newName: "Cadastro do contrato",
  newUserEmail: "cadastro-contrato@luxclin.dev",
  freeSlot: "2026-09-10T14:00:00",
  rescheduleSlot: "2026-09-10T15:00:00",
  appointmentToReschedule: IDS.appointmentUpcoming,
  appointmentToConfirm: IDS.appointmentPending,
  appointmentToCheckIn: IDS.appointment,
  appointmentToCancel: IDS.appointmentUpcoming,
  openAppointmentForRecord: IDS.appointmentInProgress,
  recordToUpdate: IDS.recordDraft,
  recordToFinalize: IDS.recordCreated,
  upcomingAppointment: IDS.appointmentUpcoming,
  openAppointment: IDS.appointmentInProgress,
  recordedAppointment: IDS.appointmentDraft,
  finalizedAppointment: IDS.appointmentNoAddenda,
  draftRecord: IDS.recordDraft,
  finalizedRecord: IDS.recordNoAddenda,
};

type Resource = { readonly id: string };

type BusinessHour = {
  readonly weekday: number;
  readonly is_open: boolean;
  readonly opening_time: string | null;
  readonly closing_time: string | null;
};

type ClinicSettings = {
  readonly id: string;
  readonly timezone: string;
  readonly business_hours: readonly BusinessHour[];
};

const SLOTS = 13;

export async function provisionApiFixtures(api: string, token: string): Promise<Provisioned> {
  const stamp = Date.now().toString(36);
  const settings = await call<ClinicSettings>(api, token, "GET", "/api/v1/clinic/settings");
  const slotAt = slotFactory(settings);

  const professional = await call<Resource>(api, token, "POST", "/api/v1/users", {
    name: `Profissional do contrato ${stamp}`,
    email: `profissional-contrato-${stamp}@luxclin.dev`,
    role: "professional",
  });
  const room = await call<Resource>(api, token, "POST", "/api/v1/rooms", {
    name: `Sala do contrato ${stamp}`,
    capacity: 1,
  });
  const client = await call<Resource>(api, token, "POST", "/api/v1/clients", {
    full_name: `Cliente do contrato ${stamp}`,
    cpf: randomCpf(),
    birth_date: "1990-01-01",
    phone: "(11) 90000-0000",
    gender: "female",
  });
  const procedure = await call<Resource>(api, token, "POST", "/api/v1/procedures", {
    name: `Procedimento do contrato ${stamp}`,
    duration_minutes: 60,
    price: 150,
    commission_type: "percentage",
    commission_value: 20,
    professional_ids: [professional.id],
  });

  const schedule = async (slot: number): Promise<string> => {
    const appointment = await call<Resource>(api, token, "POST", "/api/v1/appointments", {
      client_id: client.id,
      professional_id: professional.id,
      procedure_id: procedure.id,
      room_id: room.id,
      starts_at: slotAt(slot),
    });
    return appointment.id;
  };

  const confirmed = async (slot: number): Promise<string> => {
    const id = await schedule(slot);
    await call(api, token, "PATCH", `/api/v1/appointments/${id}/confirm`, {});
    return id;
  };

  const start = async (slot: number): Promise<string> => {
    const id = await confirmed(slot);
    await call(api, token, "PATCH", `/api/v1/appointments/${id}/check-in`, {});
    return id;
  };

  const openRecord = async (appointmentId: string): Promise<string> => {
    const record = await call<Resource>(
      api,
      token,
      "POST",
      `/api/v1/appointments/${appointmentId}/records`,
      { notes: "Evolução criada pelo harness de contrato." },
    );
    return record.id;
  };

  const upcomingAppointment = await schedule(0);
  const openAppointment = await start(1);
  const recordedAppointment = await start(2);
  const draftRecord = await openRecord(recordedAppointment);

  const finalizedAppointment = await start(3);
  const finalizedRecord = await openRecord(finalizedAppointment);
  await call(api, token, "POST", `/api/v1/records/${finalizedRecord}/finalize`, {});

  // Um agendamento por transição de sucesso: a API muda o estado de verdade, e
  // reaproveitar um deles faria o caso seguinte encontrar o agendamento já
  // consumido pelo anterior.
  const appointmentToConfirm = await schedule(4);
  const appointmentToCheckIn = await confirmed(5);
  const appointmentToCancel = await schedule(6);
  const appointmentToReschedule = await schedule(7);
  const openAppointmentForRecord = await start(8);
  const recordToUpdate = await openRecord(await start(9));
  const recordToFinalize = await openRecord(await start(10));

  const titular: Credential = {
    email: `titular-contrato-${stamp}@luxclin.dev`,
    password: "SenhaDoContrato#2026",
  };
  const session = await call<{ refresh_token: string }>(
    api,
    null,
    "POST",
    "/api/v1/portal/register",
    {
      name: `Titular do contrato ${stamp}`,
      email: titular.email,
      password: titular.password,
      password_confirmation: titular.password,
      cpf: randomCpf(),
      clinic_id: settings.id,
    },
  );

  return {
    fixtures: {
      clinic: settings.id,
      client: client.id,
      clientEmail: titular.email,
      newEmail: `titular-novo-${stamp}@luxclin.dev`,
      refreshToken: session.refresh_token,
      professional: professional.id,
      procedure: procedure.id,
      room: room.id,
      newCpf: randomCpf(),
      newName: `Cadastro do contrato ${stamp}`,
      newUserEmail: `cadastro-contrato-${stamp}@luxclin.dev`,
      freeSlot: slotAt(11),
      rescheduleSlot: slotAt(12),
      appointmentToReschedule,
      appointmentToConfirm,
      appointmentToCheckIn,
      appointmentToCancel,
      openAppointmentForRecord,
      recordToUpdate,
      recordToFinalize,
      upcomingAppointment,
      openAppointment,
      recordedAppointment,
      finalizedAppointment,
      draftRecord,
      finalizedRecord,
    },
    client: titular,
  };
}

async function call<T>(
  api: string,
  token: string | null,
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const step = `${method} ${path}`;

  let response: Response;
  try {
    response = await fetch(`${api}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    throw new Error(
      `O setup do contrato não obteve resposta em ${step}: ${error instanceof Error ? error.message : error}`,
    );
  }

  const raw = await response.text();
  if (!response.ok) {
    throw new Error(`O setup do contrato falhou em ${step} (${response.status}): ${raw}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`O setup do contrato recebeu resposta não-JSON em ${step}: ${raw.slice(0, 200)}`);
  }

  const data = (parsed as { data?: unknown }).data;
  if (data === undefined) {
    throw new Error(`O setup do contrato não achou "data" na resposta de ${step}: ${raw.slice(0, 200)}`);
  }
  return data as T;
}

/**
 * Distribui os horários do setup pelos dias abertos da clínica, na ordem em que
 * eles chegam. Exigir todos no mesmo dia amarraria o setup a uma clínica com
 * jornada longa: a semeada abre das 08h às 18h, o que dá exatamente dez
 * horários de uma hora e não sobra nenhum livre para os casos de criação.
 */
function slotFactory(settings: ClinicSettings): (slot: number) => string {
  const times: string[] = [];

  for (let ahead = 2; ahead <= 8 && times.length < SLOTS; ahead += 1) {
    const date = dateInClinic(settings.timezone, ahead);
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const hours = settings.business_hours.find((entry) => entry.weekday === weekday);
    if (!hours?.is_open || !hours.opening_time || !hours.closing_time) continue;

    const opens = Number(hours.opening_time.slice(0, 2));
    const closes = Number(hours.closing_time.slice(0, 2));

    // O procedimento do setup dura uma hora, e a API aceita o atendimento que
    // termina no instante do fechamento — a janela é fechada nas duas pontas.
    for (let hour = opens; hour + 1 <= closes && times.length < SLOTS; hour += 1) {
      times.push(`${date}T${String(hour).padStart(2, "0")}:00:00`);
    }
  }

  if (times.length < SLOTS) {
    throw new Error(
      `O setup do contrato achou ${times.length} horários na grade da clínica nos próximos oito dias, e precisa de ${SLOTS}.`,
    );
  }

  return (slot: number) => times[slot];
}

function dateInClinic(timezone: string, daysAhead: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000));
}

function randomCpf(): string {
  const digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  const check = (base: readonly number[]): number => {
    const sum = base.reduce((total, digit, index) => total + digit * (base.length + 1 - index), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };

  const first = check(digits);
  return [...digits, first, check([...digits, first])].join("");
}
