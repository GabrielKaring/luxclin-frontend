import { formatWait, retryAfterOrDefault } from "./throttle";

describe("formatWait", () => {
  test("usa singular e plural e junta minutos e segundos com e", () => {
    expect(formatWait(1)).toBe("1 segundo");
    expect(formatWait(61)).toBe("1 minuto e 1 segundo");
    expect(formatWait(120)).toBe("2 minutos");
    expect(formatWait(150)).toBe("2 minutos e 30 segundos");
  });
});

describe("retryAfterOrDefault", () => {
  test("lê o Retry-After em segundos e cai em 60 quando ele é inválido, zero ou ausente", () => {
    const withHeader = (value?: string) =>
      ({ headers: new Headers(value === undefined ? {} : { "Retry-After": value }) }) as Response;

    expect(retryAfterOrDefault(withHeader("17"))).toBe(17);
    expect(retryAfterOrDefault(withHeader("abc"))).toBe(60);
    expect(retryAfterOrDefault(withHeader("0"))).toBe(60);
    expect(retryAfterOrDefault(withHeader())).toBe(60);
  });
});
