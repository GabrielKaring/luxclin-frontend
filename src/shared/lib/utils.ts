import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: ["display", "h1", "h2", "h3", "stat", "body", "body-sm", "caption"],
        },
      ],
      tracking: [{ tracking: ["brand"] }],
    },
  },
});

/**
 * Combina classes do Tailwind CSS com suporte a condicionais.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formata valor monetário em BRL.
 * @param value - Valor em centavos ou reais
 * @param fromCents - Se true, converte de centavos para reais antes de formatar
 */
export function formatCurrency(value: number, fromCents = false): string {
  const amount = fromCents ? value / 100 : value;
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(amount);
}

const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

function toLocalDate(date: Date | string): Date {
  if (typeof date === "string" && CALENDAR_DATE.test(date)) {
    const [year, month, day] = date.split("-").map(Number);
    return new Date(year, month - 1, day);
  }

  return new Date(date);
}

/**
 * Formata uma data para o padrão brasileiro (dd/mm/aaaa).
 */
export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR").format(toLocalDate(date));
}

/**
 * Formata uma data e hora para o padrão brasileiro.
 */
export function formatDateTime(date: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(toLocalDate(date));
}

export const formatBRL = (n: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);

export const initials = (name: string) =>
  name.split(" ").filter(Boolean).slice(0, 2).map(s => s[0]?.toUpperCase()).join("");
