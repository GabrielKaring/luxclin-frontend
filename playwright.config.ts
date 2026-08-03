import { defineConfig, devices } from "@playwright/test";

/**
 * E2E do luxclin-frontend. Um stub HTTP (tests/e2e/stub) substitui o backend:
 * o Playwright sobe o stub e inicia o Next com NEXT_PUBLIC_API_URL apontando
 * para ele, então TODAS as chamadas — server components, server actions,
 * middleware e client via BFF proxy — batem no stub. Sem backend/Sail.
 * Overrides finos por teste no client-side ficam em tests/e2e/fixtures/proxy-mock.
 */
const PORT = Number(process.env.E2E_PORT ?? 3000);
const baseURL = `http://localhost:${PORT}`;
const STUB_PORT = Number(process.env.STUB_PORT ?? 8788);
const stubURL = `http://localhost:${STUB_PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["html", { open: "never" }], ["list"]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    timezoneId: "America/Sao_Paulo",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "npm run test:e2e:stub",
      url: `${stubURL}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
      env: { STUB_PORT: String(STUB_PORT) },
    },
    {
      // Na CI roda o build de produção (mais estável e rápido no cold start que
      // o `next dev` com Turbopack); localmente usa o dev server.
      command: process.env.CI
        ? `npm run start -- --port ${PORT}`
        : `npm run dev -- --port ${PORT}`,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      // O app fala com o stub em vez de um backend real. O `TZ` casa o processo do
      // Next com o `timezoneId` do browser: hoje nenhuma data é formatada em render
      // de servidor, mas se passar a ser, a divergência apareceria como mismatch de
      // hidratação em vez de asserção vermelha.
      env: { NEXT_PUBLIC_API_URL: stubURL, TZ: "America/Sao_Paulo" },
    },
  ],
});
