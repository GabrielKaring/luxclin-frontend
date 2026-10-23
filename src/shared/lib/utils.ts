import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ["control", "card", "panel", "pill"],
      shadow: ["card", "raised", "print"],
    },
    classGroups: {
      "font-size": [
        {
          text: [
            "hero",
            "display",
            "h1",
            "h2",
            "h3",
            "stat",
            "body",
            "body-sm",
            "caption",
            "eyebrow",
            "quote",
            "lead",
          ],
        },
      ],
      tracking: [{ tracking: ["brand"] }],
      size: [{ size: ["icon-sm", "icon-md", "icon-lg"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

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

export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR").format(toLocalDate(date));
}

export function formatDateTime(date: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(toLocalDate(date));
}

export const formatBRL = (n: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);

export const initials = (name: string) =>
  name
    .normalize("NFC")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0].toLocaleUpperCase("pt-BR"))
    .join("");
