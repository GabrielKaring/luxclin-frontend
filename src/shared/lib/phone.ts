import { onlyDigits } from "./cpf";

/** Aplica a máscara (00) 00000-0000 progressivamente conforme o usuário digita. */
export function maskPhone(value: string): string {
  return onlyDigits(value)
    .slice(0, 11)
    .replace(/^(\d{2})(\d)/, "($1) $2")
    .replace(/(\d{5})(\d)/, "$1-$2")
    .replace(/(\d{4})(\d)$/, "$1-$2");
}

export const PHONE_PATTERN = /^\(\d{2}\)\s?\d{4,5}-\d{4}$/;
