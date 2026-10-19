export const CLINIC_TIMEZONES = [
  { value: "America/Sao_Paulo", label: "Brasília (UTC-3)" },
  { value: "America/Fortaleza", label: "Fortaleza (UTC-3)" },
  { value: "America/Manaus", label: "Manaus (UTC-4)" },
  { value: "America/Cuiaba", label: "Cuiabá (UTC-4)" },
  { value: "America/Rio_Branco", label: "Rio Branco (UTC-5)" },
  { value: "America/Noronha", label: "Fernando de Noronha (UTC-2)" },
] as const;

export const DEFAULT_CLINIC_TIMEZONE = "America/Sao_Paulo";

export const TIMEZONE_VALUES = CLINIC_TIMEZONES.map((timezone) => timezone.value) as [
  string,
  ...string[],
];

export const HALF_HOUR_PATTERN = /^([01]\d|2[0-3]):(00|30)$/;

export const TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hours = String(Math.floor(index / 2)).padStart(2, "0");
  const minutes = index % 2 === 0 ? "00" : "30";

  return `${hours}:${minutes}`;
});
