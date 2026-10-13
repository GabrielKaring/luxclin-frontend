import { normalizeClinicAccess, normalizeClinicBilling } from "@/shared/lib/billing/normalize";
import { accessBanner } from "./accessBanner";

const CLINIC_ZONE = "America/Sao_Paulo";

const ME_ACCESS = {
  trial: {
    status: "trial",
    trial_ends_at: "2026-10-27T14:17:57.000000Z",
    deletion_at: null,
    current_period_end: null,
    grace_ends_at: null,
    blocked_at: null,
  },
  trial_expired: {
    status: "trial_expired",
    trial_ends_at: "2026-10-12T14:17:57.000000Z",
    deletion_at: "2027-01-10T14:17:57.000000Z",
    current_period_end: null,
    grace_ends_at: null,
    blocked_at: null,
  },
  active: {
    status: "active",
    trial_ends_at: null,
    deletion_at: null,
    current_period_end: "2026-11-02T14:17:57.000000Z",
    grace_ends_at: "2026-11-09T14:17:57.000000Z",
    blocked_at: "2026-12-09T14:17:57.000000Z",
  },
  scheduled_cancel: {
    status: "active",
    trial_ends_at: null,
    deletion_at: null,
    current_period_end: "2026-10-23T14:17:57.000000Z",
    grace_ends_at: null,
    blocked_at: "2026-11-22T14:17:57.000000Z",
  },
  past_due: {
    status: "past_due",
    trial_ends_at: null,
    deletion_at: null,
    current_period_end: "2026-10-11T14:17:57.000000Z",
    grace_ends_at: "2026-10-18T14:17:57.000000Z",
    blocked_at: "2026-11-17T14:17:57.000000Z",
  },
  suspended: {
    status: "suspended",
    trial_ends_at: null,
    deletion_at: null,
    current_period_end: "2026-10-03T14:17:57.000000Z",
    grace_ends_at: "2026-10-10T14:17:57.000000Z",
    blocked_at: "2026-11-09T14:17:57.000000Z",
  },
  canceled: {
    status: "canceled",
    trial_ends_at: null,
    deletion_at: null,
    current_period_end: "2026-10-11T14:17:57.000000Z",
    grace_ends_at: null,
    blocked_at: "2026-11-10T14:17:57.000000Z",
  },
  blocked: {
    status: "blocked",
    trial_ends_at: null,
    deletion_at: null,
    current_period_end: "2026-07-15T14:17:57.000000Z",
    grace_ends_at: "2026-07-22T14:17:57.000000Z",
    blocked_at: "2026-08-21T14:17:57.000000Z",
  },
};

const OWNER = { can_manage: true, contact_name: "Mauro Adriano Aragão" };
const RECEPTION = { can_manage: false, contact_name: "Mauro Adriano Aragão" };
const RECEPTION_WITHOUT_CONTACT = { can_manage: false, contact_name: null };

function bannerFor(access: unknown, billing: unknown) {
  return accessBanner(normalizeClinicAccess(access), normalizeClinicBilling(billing), CLINIC_ZONE);
}

afterEach(() => jest.useRealTimers());

describe("aviso de acesso da clínica", () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(new Date("2026-10-13T15:00:00.000Z")));

  it.each([
    { status: "trial", details: ["Teste até 27/10/2026."], action: { label: "Assinar", href: "/billing/plans" } },
    { status: "trial_expired", details: ["Teste encerrado; dados eliminados em 10/01/2027."], action: { label: "Assinar", href: "/billing/plans" } },
    { status: "past_due", details: ["Pagamento pendente desde 11/10/2026.", "Acesso total até 18/10/2026."], action: { label: "Regularizar", href: "/billing/plans" } },
    { status: "suspended", details: ["Pagamento pendente desde 03/10/2026.", "Bloqueio em 09/11/2026."], action: { label: "Regularizar", href: "/billing/plans" } },
    { status: "canceled", details: ["Acesso pago até 11/10/2026.", "Bloqueio em 10/11/2026."], action: { label: "Reativar", href: "/billing/plans" } },
    { status: "blocked", details: ["Bloqueada desde 21/08/2026."], action: { label: "Reativar", href: "/billing/plans" } },
  ] as const)("em $status mostra ao owner a régua de datas e a ação $action.label", ({ status, details, action }) => {
    const banner = bannerFor(ME_ACCESS[status], OWNER);

    expect(banner?.details).toEqual(details);
    expect(banner?.action).toEqual(action);
    expect(banner?.contact).toBeNull();
  });

  it("com o teste vencido avisa que a clínica está em somente leitura", () => {
    expect(bannerFor(ME_ACCESS.trial_expired, OWNER)?.headline).toMatch(/somente leitura/);
  });

  it.each([
    { who: "assinatura ativa", access: ME_ACCESS.active },
    { who: "cancelamento agendado", access: ME_ACCESS.scheduled_cancel },
    { who: "usuário sem bloco de acesso", access: null },
  ])("não mostra aviso com $who", ({ access }) => {
    expect(bannerFor(access, OWNER)).toBeNull();
  });

  it.each([
    { who: "o responsável pela cobrança", billing: RECEPTION, contact: /^Fale com Mauro Adriano Aragão\b/ },
    { who: "o responsável pela clínica quando o /me não traz o nome", billing: RECEPTION_WITHOUT_CONTACT, contact: /^Fale com o responsável pela clínica\b/ },
    { who: "o responsável pela clínica sem bloco de cobrança", billing: null, contact: /^Fale com o responsável pela clínica\b/ },
  ])("mostra à equipe $who no lugar da ação", ({ billing, contact }) => {
    const banner = bannerFor(ME_ACCESS.suspended, billing);

    expect(banner?.contact).toMatch(contact);
    expect(banner?.action).toBeNull();
  });
});

describe("dias restantes do teste gratuito", () => {
  it.each([
    { now: "2026-10-13T15:00:00.000Z", ends: "2026-10-27T14:17:57.000000Z", headline: "faltam 14 dias" },
    { now: "2026-10-26T15:00:00.000Z", ends: "2026-10-27T14:17:57.000000Z", headline: "falta 1 dia" },
    { now: "2026-10-27T13:00:00.000Z", ends: "2026-10-27T14:17:57.000000Z", headline: "último dia" },
    { now: "2026-10-26T02:30:00.000Z", ends: "2026-10-26T14:17:57.000000Z", headline: "falta 1 dia" },
    { now: "2026-10-13T03:30:00.000Z", ends: "2026-10-15T02:00:00.000000Z", headline: "falta 1 dia" },
  ])("às $now com o fim em $ends mostra $headline pelo calendário da clínica", ({ now, ends, headline }) => {
    jest.useFakeTimers().setSystemTime(new Date(now));

    const banner = bannerFor({ ...ME_ACCESS.trial, trial_ends_at: ends }, OWNER);

    expect(banner?.headline).toContain(headline);
  });
});
