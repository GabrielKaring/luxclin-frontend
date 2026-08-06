/**
 * Classe do `<select>` nativo usado na tela de configurações.
 *
 * A grade registra os campos direto no React Hook Form via `register`, o que
 * pede o elemento nativo em vez do `Select` do Radix — e a mesma aparência é
 * usada pelo fuso e pelos horários de cada dia, em componentes diferentes.
 */
export const SELECT_CLASS =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
