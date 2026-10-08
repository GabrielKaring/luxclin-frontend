/** @jest-environment node */

export {};

const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

let warn: jest.SpyInstance;

async function load(): Promise<typeof import("./client-ip").trustedClientIp> {
  return (await import("./client-ip")).trustedClientIp;
}

function forwardedFor(value?: string): Headers {
  return new Headers(value === undefined ? {} : { "x-forwarded-for": value });
}

function setNodeEnv(value: string | undefined): void {
  (process.env as Record<string, string | undefined>).NODE_ENV = value;
}

beforeEach(() => {
  jest.resetModules();
  jest.useFakeTimers().setSystemTime(new Date("2026-10-08T12:00:00Z"));
  warn = jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  jest.useRealTimers();
  warn.mockRestore();
  setNodeEnv(ORIGINAL_NODE_ENV);
});

describe("trustedClientIp", () => {
  test("devolve o hop mais próximo de x-forwarded-for, sem a porta, inclusive IPv6 entre colchetes", async () => {
    const trustedClientIp = await load();

    expect(trustedClientIp(forwardedFor("203.0.113.9, 198.51.100.7"))).toBe("198.51.100.7");
    expect(trustedClientIp(forwardedFor("203.0.113.9, 198.51.100.7:4321"))).toBe("198.51.100.7");
    expect(trustedClientIp(forwardedFor("[2001:db8::1]:443"))).toBe("2001:db8::1");
  });

  test("devolve null quando o hop mais próximo não é IP ou o cabeçalho falta", async () => {
    const trustedClientIp = await load();

    expect(trustedClientIp(forwardedFor("198.51.100.7, lixo"))).toBeNull();
    expect(trustedClientIp(forwardedFor())).toBeNull();
  });

  test("avisa a degradação no máximo uma vez a cada cinco minutos", async () => {
    const trustedClientIp = await load();

    trustedClientIp(forwardedFor());
    jest.advanceTimersByTime(5 * 60 * 1000 - 1);
    trustedClientIp(forwardedFor());
    expect(warn).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1);
    trustedClientIp(forwardedFor());
    expect(warn).toHaveBeenCalledTimes(2);
  });

  test("em produção devolve o hop de rede interna e avisa a degradação", async () => {
    setNodeEnv("production");
    const trustedClientIp = await load();

    expect(trustedClientIp(forwardedFor("10.0.0.5"))).toBe("10.0.0.5");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("loopback ou rede privada"));

    warn.mockClear();
    jest.advanceTimersByTime(5 * 60 * 1000);
    expect(trustedClientIp(forwardedFor("198.51.100.7"))).toBe("198.51.100.7");
    expect(warn).not.toHaveBeenCalled();
  });
});
