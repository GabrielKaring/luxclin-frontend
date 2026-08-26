import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { ProbeReport } from "../unit/today-at-clinic-probe";

/**
 * O dia "de hoje" que o portal usa como piso do seletor de data.
 *
 * Estas asserções rodam fora do browser de propósito. No Chromium sob relógio
 * falso do Playwright, ler a hora intrínseca do ambiente devolve o mesmo
 * instante fixado — nenhum teste de tela consegue, portanto, flagrar quem
 * dispensa o instante recebido. No processo Node a diferença aparece, e é ela
 * que impede a regressão de voltar calada e o dia de derivar com o calendário.
 */

const CLINIC_DAY = "2027-03-14";
const DEVICE_DAY = "2027-03-15";

const DEVICE_TIMEZONE = "Asia/Tokyo";

const PROBE = join(__dirname, "..", "unit", "today-at-clinic-probe.ts");
const PROBE_TSCONFIG = join(__dirname, "..", "unit", "tsconfig.json");

let cached: ProbeReport | null = null;

function probeReport(): ProbeReport {
  if (cached) return cached;

  const stdout = execFileSync(process.execPath, ["--import", "tsx", PROBE], {
    cwd: join(__dirname, "..", ".."),
    encoding: "utf-8",
    env: { ...process.env, TSX_TSCONFIG_PATH: PROBE_TSCONFIG, TZ: DEVICE_TIMEZONE },
  });
  const lines = stdout.trim().split("\n");

  cached = JSON.parse(lines[lines.length - 1]) as ProbeReport;

  return cached;
}

test.describe("hoje no fuso da clínica", () => {
  test("o dia sai do instante recebido, não do calendário do ambiente", () => {
    const report = probeReport();

    expect(report.failure, "a resolução do dia falhou").toBeNull();
    expect(report.atClinic).toBe(CLINIC_DAY);
    // Contraprova: o instante fixado está longe do calendário real, então quem
    // ignora o instante devolve outro dia.
    expect(report.realDayAtClinic, "a fixture encostou no calendário real").not.toBe(
      CLINIC_DAY,
    );
    expect(report.atClinic, "o dia veio do relógio do ambiente").not.toBe(
      report.realDayAtClinic,
    );
  });

  test("o fuso da clínica decide o dia, mesmo com o dispositivo já no seguinte", () => {
    const report = probeReport();

    expect(report.deviceTimezone).toBe(DEVICE_TIMEZONE);
    expect(report.atClinic).toBe(CLINIC_DAY);
    expect(report.atClinic).not.toBe(DEVICE_DAY);
  });

  test("sem fuso da clínica o dia cai no do dispositivo", () => {
    const report = probeReport();

    expect(report.failure, "a ausência de fuso derrubou a resolução").toBeNull();
    expect(report.onDevice).toBe(DEVICE_DAY);
  });

  test("a virada da meia-noite na clínica troca o dia", () => {
    const report = probeReport();

    // Um minuto antes e um minuto depois da meia-noite na clínica: é a fronteira
    // em que o piso do seletor precisa avançar, e nenhum outro instante o move.
    expect(report.beforeMidnightAtClinic).toBe("2027-03-14");
    expect(report.afterMidnightAtClinic).toBe("2027-03-15");
  });

  test("mês e dia de um dígito saem com zero à esquerda", () => {
    const report = probeReport();

    // O `input[type=date]` só aceita YYYY-MM-DD; "2027-1-5" viraria valor vazio
    // e piso nenhum.
    expect(report.singleDigitDay).toBe("2027-01-05");
  });
});
