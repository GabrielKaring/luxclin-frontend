import { billingContact } from "@/shared/lib/billing/labels";
import { ownerAction } from "@/shared/lib/billing/owner-action";
import { calendarDate } from "@/shared/lib/datetime";
import type { ClinicAccess, ClinicAccessStatus, ClinicBilling } from "@/shared/types/billing";
import { periodDetails } from "./period";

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
}

const BANNER_RULES: Record<BannerStatus, BannerRule> = {
  trial: { tone: "info", headline: "Clínica em teste gratuito" },
  trial_expired: { tone: "warning", headline: "Clínica em somente leitura" },
  past_due: { tone: "warning", headline: "Assinatura não renovada" },
  suspended: { tone: "danger", headline: "Assinatura suspensa, clínica em somente leitura" },
  canceled: { tone: "warning", headline: "Assinatura cancelada, clínica em somente leitura" },
  blocked: { tone: "danger", headline: "Acesso da clínica bloqueado" },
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
  const { label, href, contactPurpose } = ownerAction(status);
  const canManage = billing?.canManage === true;

  return {
    tone: rule.tone,
    headline:
      status === "trial" ? trialHeadline(access.trialEndsAt, timeZone, now) : rule.headline,
    details: periodDetails(access, timeZone).map(({ term, value }) => `${term} ${value}.`),
    action: canManage ? { label, href } : null,
    contact: canManage ? null : `Fale com ${billingContact(billing)} ${contactPurpose}.`,
  };
}
