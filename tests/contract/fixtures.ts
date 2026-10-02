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
  | "updateCpf"
  | "newName"
  | "updateName"
  | "newUserEmail"
  | "newProfessionalEmail"
  | "freeSlot"
  | "rescheduleSlot"
  | "appointmentToReschedule"
  | "appointmentToConfirm"
  | "appointmentToCheckIn"
  | "appointmentToCancel"
  | "openAppointmentForRecord"
  | "recordToUpdate"
  | "recordToFinalize"
  | "clientToUpdate"
  | "clientToDelete"
  | "userToUpdate"
  | "roomToUpdate"
  | "roomToDelete"
  | "roomToDeactivate"
  | "equipmentToUpdate"
  | "equipmentToDelete"
  | "equipmentToDeactivate"
  | "procedureToUpdate"
  | "procedureToDelete"
  | "procedureToDeactivate"
  | "upcomingAppointment"
  | "openAppointment"
  | "recordedAppointment"
  | "finalizedAppointment"
  | "draftRecord"
  | "finalizedRecord"
  | "commissionPeriod"
  | "loggedProfessionalSlug";

export type Fixtures = Readonly<Record<FixtureName, string>>;

export type Credential = { readonly email: string; readonly password: string };

export const SEEDED_PROFESSIONAL: Credential = {
  email: "profissional@luxclin.app.br",
  password: "password",
};

export type Provisioned = {
  readonly fixtures: Fixtures;
  readonly client: Credential;
};

export const STUB_FIXTURES: Fixtures = {
  clinic: CLINIC_ID,
  client: IDS.client,
  clientEmail: USERS.client.email,
  newEmail: "titular-novo@luxclin.app.br",
  refreshToken: refreshTokenFor("client"),
  professional: IDS.professional,
  procedure: IDS.procedure,
  room: IDS.room,
  newCpf: "529.982.247-25",
  updateCpf: "111.444.777-35",
  newName: "Cadastro do contrato",
  updateName: "Cadastro revisado do contrato",
  newUserEmail: "cadastro-contrato@luxclin.app.br",
  newProfessionalEmail: "profissional-convidado@luxclin.app.br",
  freeSlot: "2026-09-10T14:00:00",
  rescheduleSlot: "2026-09-10T15:00:00",
  appointmentToReschedule: IDS.appointmentUpcoming,
  appointmentToConfirm: IDS.appointmentPending,
  appointmentToCheckIn: IDS.appointment,
  appointmentToCancel: IDS.appointmentUpcoming,
  openAppointmentForRecord: IDS.appointmentInProgress,
  recordToUpdate: IDS.recordDraft,
  recordToFinalize: IDS.recordCreated,
  clientToUpdate: IDS.client,
  clientToDelete: IDS.client,
  userToUpdate: IDS.userProfessional,
  roomToUpdate: IDS.room,
  roomToDelete: IDS.room,
  roomToDeactivate: IDS.room,
  equipmentToUpdate: IDS.equipment,
  equipmentToDelete: IDS.equipment,
  equipmentToDeactivate: IDS.equipment,
  procedureToUpdate: IDS.procedure,
  procedureToDelete: IDS.procedure,
  procedureToDeactivate: IDS.procedure,
  upcomingAppointment: IDS.appointmentUpcoming,
  openAppointment: IDS.appointmentInProgress,
  recordedAppointment: IDS.appointmentDraft,
  finalizedAppointment: IDS.appointmentNoAddenda,
  draftRecord: IDS.recordDraft,
  finalizedRecord: IDS.recordNoAddenda,
  commissionPeriod: "2026-09",
  loggedProfessionalSlug: slugOf(USERS.professional.name),
};

type Resource = { readonly id: string };

type Assignment = { readonly professional: string; readonly procedure: string };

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

const SLOTS = 14;

export const SEEDED_BUSINESS_HOURS: readonly BusinessHour[] = [0, 1, 2, 3, 4, 5, 6].map(
  (weekday) => ({ weekday, is_open: true, opening_time: "08:00", closing_time: "18:00" }),
);

function assertSeededSchedule(settings: ClinicSettings): void {
  const shape = (hours: readonly BusinessHour[]): string =>
    [...hours]
      .sort((a, b) => a.weekday - b.weekday)
      .map((h) => `${h.weekday}:${h.is_open ? `${h.opening_time}-${h.closing_time}` : "fechado"}`)
      .join(" ");

  const found = shape(settings.business_hours);
  const expected = shape(SEEDED_BUSINESS_HOURS);
  if (found === expected) return;

  throw new Error(
    "A grade de funcionamento da clínica não é a semeada, e o caso de sucesso de " +
      "PUT /clinic/settings a reescreveria com a semeada — mudando a agenda no meio da execução.\n" +
      `  esperado: ${expected}\n` +
      `  na API:   ${found}\n` +
      "Recrie o banco do contract-api, ou alinhe SEEDED_BUSINESS_HOURS ao que o backend semeia.",
  );
}

export async function provisionApiFixtures(api: string, token: string): Promise<Provisioned> {
  const stamp = Date.now().toString(36);
  const settings = await call<ClinicSettings>(api, token, "GET", "/api/v1/clinic/settings");
  assertSeededSchedule(settings);
  const slotAt = slotFactory(settings);

  const professional = await call<Resource>(api, token, "POST", "/api/v1/users", {
    name: `Profissional do contrato ${stamp}`,
    email: `profissional-contrato-${stamp}@luxclin.app.br`,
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
  const seededProfessional = await findSeededProfessional(api, token);
  const procedure = await call<Resource>(api, token, "POST", "/api/v1/procedures", {
    name: `Procedimento do contrato ${stamp}`,
    duration_minutes: 60,
    price: 150,
    commission_type: "percentage",
    commission_value: 20,
    professional_ids: [professional.id],
  });

  const commissionedProcedure = await call<Resource>(api, token, "POST", "/api/v1/procedures", {
    name: `Procedimento comissionado do contrato ${stamp}`,
    duration_minutes: 60,
    price: 200,
    commission_type: "percentage",
    commission_value: 15,
    professional_ids: [seededProfessional.id],
  });

  const schedule = async (
    slot: number,
    by: Assignment = { professional: professional.id, procedure: procedure.id },
  ): Promise<string> => {
    const appointment = await call<Resource>(api, token, "POST", "/api/v1/appointments", {
      client_id: client.id,
      professional_id: by.professional,
      procedure_id: by.procedure,
      room_id: room.id,
      starts_at: slotAt(slot),
    });
    return appointment.id;
  };

  const confirmed = async (slot: number, by?: Assignment): Promise<string> => {
    const id = await schedule(slot, by);
    await call(api, token, "PATCH", `/api/v1/appointments/${id}/confirm`, {});
    return id;
  };

  const start = async (slot: number, by?: Assignment): Promise<string> => {
    const id = await confirmed(slot, by);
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

  const commissionSlot = 13;
  const commissionedRecord = await openRecord(
    await start(commissionSlot, {
      professional: seededProfessional.id,
      procedure: commissionedProcedure.id,
    }),
  );
  await call(api, token, "POST", `/api/v1/records/${commissionedRecord}/finalize`, {});

  const appointmentToConfirm = await schedule(4);
  const appointmentToCheckIn = await confirmed(5);
  const appointmentToCancel = await schedule(6);
  const appointmentToReschedule = await schedule(7);
  const openAppointmentForRecord = await start(8);
  const recordToUpdate = await openRecord(await start(9));
  const recordToFinalize = await openRecord(await start(10));

  const spare = async (kind: string, body: Record<string, unknown>): Promise<string> =>
    (await call<Resource>(api, token, "POST", `/api/v1/${kind}`, body)).id;

  const spareClient = (n: number): Promise<string> =>
    spare("clients", {
      full_name: `Cliente descartável ${n} do contrato ${stamp}`,
      cpf: randomCpf(),
      birth_date: "1990-01-01",
      phone: "(11) 90000-0000",
      gender: "female",
    });
  const spareRoom = (n: number): Promise<string> =>
    spare("rooms", { name: `Sala descartável ${n} do contrato ${stamp}`, capacity: 1 });
  const spareEquipment = (n: number): Promise<string> =>
    spare("equipment", { name: `Equipamento descartável ${n} do contrato ${stamp}` });
  const spareProcedure = (n: number): Promise<string> =>
    spare("procedures", {
      name: `Procedimento descartável ${n} do contrato ${stamp}`,
      duration_minutes: 30,
      price: 90,
      commission_type: "percentage",
      commission_value: 10,
      professional_ids: [professional.id],
    });

  const clientToUpdate = await spareClient(1);
  const clientToDelete = await spareClient(2);
  const userToUpdate = await spare("users", {
    name: `Recepção do contrato ${stamp}`,
    email: `recepcao-contrato-${stamp}@luxclin.app.br`,
    role: "receptionist",
  });
  const roomToUpdate = await spareRoom(1);
  const roomToDelete = await spareRoom(2);
  const roomToDeactivate = await spareRoom(3);
  const equipmentToUpdate = await spareEquipment(1);
  const equipmentToDelete = await spareEquipment(2);
  const equipmentToDeactivate = await spareEquipment(3);
  const procedureToUpdate = await spareProcedure(1);
  const procedureToDelete = await spareProcedure(2);
  const procedureToDeactivate = await spareProcedure(3);

  const titular: Credential = {
    email: `titular-contrato-${stamp}@luxclin.app.br`,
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
      newEmail: `titular-novo-${stamp}@luxclin.app.br`,
      refreshToken: session.refresh_token,
      professional: professional.id,
      procedure: procedure.id,
      room: room.id,
      newCpf: randomCpf(),
      updateCpf: randomCpf(),
      newName: `Cadastro do contrato ${stamp}`,
      updateName: `Cadastro revisado do contrato ${stamp}`,
      newUserEmail: `cadastro-contrato-${stamp}@luxclin.app.br`,
      newProfessionalEmail: `profissional-convidado-${stamp}@luxclin.app.br`,
      freeSlot: slotAt(11),
      rescheduleSlot: slotAt(12),
      appointmentToReschedule,
      appointmentToConfirm,
      appointmentToCheckIn,
      appointmentToCancel,
      openAppointmentForRecord,
      recordToUpdate,
      recordToFinalize,
      clientToUpdate,
      clientToDelete,
      userToUpdate,
      roomToUpdate,
      roomToDelete,
      roomToDeactivate,
      equipmentToUpdate,
      equipmentToDelete,
      equipmentToDeactivate,
      procedureToUpdate,
      procedureToDelete,
      procedureToDeactivate,
      upcomingAppointment,
      openAppointment,
      recordedAppointment,
      finalizedAppointment,
      draftRecord,
      finalizedRecord,
      commissionPeriod: slotAt(commissionSlot).slice(0, 7),
      loggedProfessionalSlug: slugOf(seededProfessional.name),
    },
    client: titular,
  };
}

type StaffUser = Resource & { readonly name: string; readonly email: string };

export function slugOf(name: string): string {
  return name
    .normalize("NFD")
    .replaceAll(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-|-$/g, "");
}

async function findSeededProfessional(api: string, token: string): Promise<StaffUser> {
  const { email } = SEEDED_PROFESSIONAL;
  const users = await call<StaffUser[]>(
    api,
    token,
    "GET",
    `/api/v1/users?search=${encodeURIComponent(email)}`,
  );
  const found = users.find((user) => user.email === email);
  if (!found) {
    throw new Error(`O setup do contrato não achou o profissional semeado ${email} em /api/v1/users.`);
  }
  return found;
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

function slotFactory(settings: ClinicSettings): (slot: number) => string {
  const times: string[] = [];

  for (let ahead = 2; ahead <= 8 && times.length < SLOTS; ahead += 1) {
    const date = dateInClinic(settings.timezone, ahead);
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const hours = settings.business_hours.find((entry) => entry.weekday === weekday);
    if (!hours?.is_open || !hours.opening_time || !hours.closing_time) continue;

    const opens = Number(hours.opening_time.slice(0, 2));
    const closes = Number(hours.closing_time.slice(0, 2));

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
