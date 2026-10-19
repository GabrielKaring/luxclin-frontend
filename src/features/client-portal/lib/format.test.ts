import { formatDuration, formatWhenAtClinic } from "./format";

describe("formatWhenAtClinic", () => {
  test("avisa que é o horário da clínica só quando o fuso dela muda o que o aparelho mostraria", () => {
    expect(formatWhenAtClinic("2026-10-08T13:00:00Z", "America/Sao_Paulo")).toMatch(
      /às 10:00 \(horário da clínica\)$/,
    );
    expect(formatWhenAtClinic("2026-10-08T13:00:00Z", "UTC")).toMatch(/às 13:00$/);
    expect(formatWhenAtClinic("2026-10-08T13:00:00Z", undefined)).toMatch(/às 13:00$/);
  });
});

describe("formatDuration", () => {
  test("esconde duração vazia, usa min abaixo de uma hora e horas com minutos em dois dígitos", () => {
    expect(formatDuration(null)).toBeNull();
    expect(formatDuration(0)).toBeNull();
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(65)).toBe("1h05");
    expect(formatDuration(120)).toBe("2h");
  });
});
