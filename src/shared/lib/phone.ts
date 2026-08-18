import { onlyDigits } from "./cpf";

export function maskPhone(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  const beforeDash = digits.length > 10 ? 5 : 4;

  return digits
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(new RegExp(String.raw`(\d{${beforeDash}})(\d)`), "$1-$2");
}

export const PHONE_PATTERN = /^\(\d{2}\)\s?\d{4,5}-\d{4}$/;
