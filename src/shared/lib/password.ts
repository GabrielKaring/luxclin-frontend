import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;

const LOWERCASE_PATTERN = /\p{Ll}/u;
const UPPERCASE_PATTERN = /\p{Lu}/u;
const NUMBER_PATTERN = /\p{N}/u;
const SYMBOL_PATTERN = /[\p{Z}\p{S}\p{P}]/u;

export const PASSWORD_MESSAGES = {
  min: `O campo senha deve ter ao menos ${PASSWORD_MIN_LENGTH} caracteres.`,
  mixed: "A senha deve conter ao menos uma letra maiúscula e uma minúscula.",
  numbers: "A senha deve conter ao menos um número.",
  symbols: "A senha deve conter ao menos um símbolo.",
  maxBytes: `A senha é longa demais. O limite é de ${PASSWORD_MAX_BYTES} bytes — letras com acento e emojis contam mais de um.`,
} as const;

export const PASSWORD_HINT = `Ao menos ${PASSWORD_MIN_LENGTH} caracteres, com letra maiúscula, minúscula, número e símbolo.`;

export function passwordByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export const passwordSchema = z
  .string()
  .refine((value) => [...value].length >= PASSWORD_MIN_LENGTH, PASSWORD_MESSAGES.min)
  .refine(
    (value) => LOWERCASE_PATTERN.test(value) && UPPERCASE_PATTERN.test(value),
    PASSWORD_MESSAGES.mixed
  )
  .refine((value) => NUMBER_PATTERN.test(value), PASSWORD_MESSAGES.numbers)
  .refine((value) => SYMBOL_PATTERN.test(value), PASSWORD_MESSAGES.symbols)
  .refine((value) => passwordByteLength(value) <= PASSWORD_MAX_BYTES, PASSWORD_MESSAGES.maxBytes);
