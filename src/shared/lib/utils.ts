import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { localDate } from "./datetime";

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
      size: [{ size: ["icon-sm", "icon-lg"] }],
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

function toLocalDate(date: Date | string): Date {
  return (typeof date === "string" ? localDate(date) : undefined) ?? new Date(date);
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
