/** @jest-environment node */
import { contentSecurityPolicy } from "./content-security-policy";

const INTERNAL_API_URL = "http://nginx:8080/api/v1";

const ORIGINAL_ENV = {
  NODE_ENV: process.env.NODE_ENV,
  API_URL: process.env.API_URL,
};

function setEnv(name: string, value: string | undefined): void {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) delete env[name];
  else env[name] = value;
}

function sourcesOf(directiveName: string): string[] {
  const directive = contentSecurityPolicy("abc123")
    .split(";")
    .map((part) => part.trim().split(/\s+/))
    .find(([name]) => name === directiveName);

  return directive?.slice(1) ?? [];
}

afterEach(() => {
  for (const [name, value] of Object.entries(ORIGINAL_ENV)) setEnv(name, value);
});

describe("Content-Security-Policy montada a partir do ambiente do processo", () => {
  test.each([
    ["production", false],
    ["development", true],
  ])("com NODE_ENV=%s e API_URL interno, a origem do backend no img-src aparece só em development", (nodeEnv, expected) => {
    setEnv("NODE_ENV", nodeEnv);
    setEnv("API_URL", INTERNAL_API_URL);

    expect(sourcesOf("img-src").includes("http://nginx:8080")).toBe(expected);
    expect(sourcesOf("img-src")).toEqual(expect.arrayContaining(["'self'", "https://*.r2.cloudflarestorage.com"]));
  });

  test.each([
    ["production", false],
    ["development", true],
  ])("com NODE_ENV=%s, o script-src traz 'unsafe-eval' só em development", (nodeEnv, expected) => {
    setEnv("NODE_ENV", nodeEnv);

    expect(sourcesOf("script-src").includes("'unsafe-eval'")).toBe(expected);
    expect(sourcesOf("script-src")).toEqual(expect.arrayContaining(["'self'", "'nonce-abc123'", "'strict-dynamic'"]));
  });
});
