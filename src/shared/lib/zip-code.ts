import { onlyDigits } from "./cpf";

export function maskZipCode(value: string): string {
  return onlyDigits(value)
    .slice(0, 8)
    .replace(/^(\d{5})(\d)/, "$1-$2");
}

export const ZIP_CODE_PATTERN = /^\d{5}-\d{3}$/;
