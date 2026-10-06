import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { ProbeCall, ProbeReport } from "../unit/client-ip-probe";

const PROBE = join(__dirname, "..", "unit", "client-ip-probe.ts");
const PROBE_TSCONFIG = join(__dirname, "..", "unit", "tsconfig.json");

const DOC = "docs/arquitetura/02-bff-proxy-api.md";

const FIVE_MINUTES_MS = 5 * 60 * 1000;

const PUBLIC_IP = "203.0.113.7";
const NOT_AN_IP = "nao-e-um-ip";
const PROXY_LOOPBACK = "::ffff:127.0.0.1";
const PRIVATE_IP = "10.20.30.40";

function runProbe(nodeEnv: "production" | "development", calls: ProbeCall[]): ProbeReport {
  const stdout = execFileSync(
    process.execPath,
    ["--conditions=react-server", "--import", "tsx", PROBE, JSON.stringify(calls)],
    {
      cwd: join(__dirname, "..", ".."),
      encoding: "utf8",
      env: { ...process.env, TSX_TSCONFIG_PATH: PROBE_TSCONFIG, NODE_ENV: nodeEnv },
    },
  );
  const lastLine = stdout.trim().split("\n").at(-1) ?? "";
  const report = JSON.parse(lastLine) as ProbeReport;

  expect(report.failure, "trustedClientIp lançou em vez de seguir").toBeNull();
  expect(report.nodeEnv).toBe(nodeEnv);

  return report;
}

const DEGRADED = [
  { reason: "header ausente", forwardedFor: null, resolvesTo: null },
  { reason: "hop mais próximo não é IP", forwardedFor: `${PUBLIC_IP}, ${NOT_AN_IP}`, resolvesTo: null },
  {
    reason: "hop mais próximo é o loopback do proxy",
    forwardedFor: `${PUBLIC_IP}, ${PROXY_LOOPBACK}`,
    resolvesTo: PROXY_LOOPBACK,
  },
  {
    reason: "hop mais próximo é rede privada",
    forwardedFor: `${PUBLIC_IP}, ${PRIVATE_IP}`,
    resolvesTo: PRIVATE_IP,
  },
] as const;

test.describe("aviso de camada por origem degradada", () => {
  for (const { reason, forwardedFor, resolvesTo } of DEGRADED) {
    test(`${reason} em produção gera uma linha que aponta a documentação, sem o IP, e o IP resolvido não muda`, () => {
      const report = runProbe("production", [{ atMs: 0, forwardedFor }]);

      expect(report.resolved).toEqual([resolvesTo]);
      expect(report.warnings).toHaveLength(1);

      const [line] = report.warnings;

      expect(line).not.toContain("\n");
      expect(line).toContain(DOC);
      for (const value of [PUBLIC_IP, NOT_AN_IP, "127.0.0.1", PRIVATE_IP]) {
        expect(line, `a linha vazou ${value}`).not.toContain(value);
      }
    });
  }

  test("cada motivo sai com um texto próprio", () => {
    const lines = DEGRADED.slice(0, 3).map(
      ({ forwardedFor }) => runProbe("production", [{ atMs: 0, forwardedFor }]).warnings[0],
    );

    expect(new Set(lines).size).toBe(3);
  });

  test("hop público em produção não gera aviso", () => {
    const report = runProbe("production", [{ atMs: 0, forwardedFor: `10.0.0.1, ${PUBLIC_IP}` }]);

    expect(report.resolved).toEqual([PUBLIC_IP]);
    expect(report.warnings).toEqual([]);
  });

  test("hop loopback em desenvolvimento não gera aviso", () => {
    const report = runProbe("development", [{ atMs: 0, forwardedFor: PROXY_LOOPBACK }]);

    expect(report.resolved).toEqual([PROXY_LOOPBACK]);
    expect(report.warnings).toEqual([]);
  });

  test("a janela de 5 minutos vale para todos os motivos juntos e reabre ao fim", () => {
    const report = runProbe("production", [
      { atMs: 0, forwardedFor: null },
      { atMs: 1000, forwardedFor: NOT_AN_IP },
      { atMs: FIVE_MINUTES_MS - 1000, forwardedFor: PRIVATE_IP },
      { atMs: FIVE_MINUTES_MS + 1000, forwardedFor: PRIVATE_IP },
    ]);

    expect(report.resolved).toEqual([null, null, PRIVATE_IP, PRIVATE_IP]);
    expect(report.warnings).toHaveLength(2);
  });
});
