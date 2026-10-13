import { billingContact } from "@/shared/lib/billing/labels";
import { calendarDate } from "@/shared/lib/datetime";
import type { ClinicAccess, ClinicAccessStatus, ClinicBilling } from "@/shared/types/billing";
import { periodDetails } from "./period";
import { PLANS_HREF, SUBSCRIPTION_HREF } from "./routes";

export type AccessBannerTone = "info" | "warning" | "danger";

export interface AccessBannerAction {
  label: string;
  href: string;
}

export interface AccessBannerContent {
  tone: AccessBannerTone;
  headline: string;
  details: string[];
  action: AccessBannerAction | null;
  contact: string | null;
}

type BannerStatus = Exclude<ClinicAccessStatus, "active">;

interface BannerRule {
  tone: AccessBannerTone;
  headline: string;
  action: AccessBannerAction;
  contactPurpose: string;
}

const SUBSCRIBE = { label: "Assinar", href: PLANS_HREF };
const SETTLE = { label: "Regularizar", href: SUBSCRIPTION_HREF };
const REACTIVATE = { label: "Reativar", href: PLANS_HREF };

const BANNER_RULES: Record<BannerStatus, BannerRule> = {
  trial: {
    tone: "info",
    headline: "Clínica em teste gratuito",
    action: SUBSCRIBE,
    contactPurpose: "para assinar",
  },
  trial_expired: {
    tone: "warning",
    headline: "Clínica em somente leitura",
    action: SUBSCRIBE,
    contactPurpose: "para assinar",
  },
  past_due: {
    tone: "warning",
    headline: "Assinatura não renovada",
    action: SETTLE,
    contactPurpose: "para regularizar a assinatura",
  },
  suspended: {
    tone: "danger",
    headline: "Assinatura suspensa, clínica em somente leitura",
    action: SETTLE,
    contactPurpose: "para regularizar a assinatura",
  },
  canceled: {
    tone: "warning",
    headline: "Assinatura cancelada, clínica em somente leitura",
    action: REACTIVATE,
    contactPurpose: "para reativar a assinatura",
  },
  blocked: {
    tone: "danger",
    headline: "Acesso da clínica bloqueado",
    action: REACTIVATE,
    contactPurpose: "para reativar a assinatura",
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;

function calendarDay(date: string): number {
  const [year, month, day] = date.split("-").map(Number);

  return Date.UTC(year, month - 1, day);
}

function trialHeadline(trialEndsAt: string | null, timeZone: string | undefined, now: number) {
  if (!trialEndsAt || Number.isNaN(Date.parse(trialEndsAt))) return BANNER_RULES.trial.headline;

  const daysLeft = Math.round(
    (calendarDay(calendarDate(trialEndsAt, timeZone)) - calendarDay(calendarDate(now, timeZone))) /
      DAY_MS,
  );

  if (daysLeft <= 0) return "Teste gratuito: último dia";
  if (daysLeft === 1) return "Teste gratuito: falta 1 dia";

  return `Teste gratuito: faltam ${daysLeft} dias`;
}

export function accessBanner(
  access: ClinicAccess | null,
  billing: ClinicBilling | null,
  timeZone?: string,
  now: number = Date.now(),
): AccessBannerContent | null {
  const status = access?.status;

  if (!access || !status || status === "active") return null;

  const rule = BANNER_RULES[status];
  const canManage = billing?.canManage === true;

  return {
    tone: rule.tone,
    headline:
      status === "trial" ? trialHeadline(access.trialEndsAt, timeZone, now) : rule.headline,
    details: periodDetails(access, timeZone).map(({ term, value }) => `${term} ${value}.`),
    action: canManage ? rule.action : null,
    contact: canManage ? null : `Fale com ${billingContact(billing)} ${rule.contactPurpose}.`,
  };
}
