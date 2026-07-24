import { defineConfig, devices } from "@playwright/test";

/**
 * E2E do luxclin-frontend. As respostas do backend são mockadas no nível do
 * browser interceptando o BFF proxy (`/api/proxy/**`), então a suíte roda sem
 * subir backend/Sail — na CI e localmente. Ver tests/e2e/fixtures.
 */
const PORT = 3000;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["html"], ["list"]] : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      // Mockamos o BFF no browser; o backend nunca é contatado, mas o app
      // precisa da variável definida para bootar.
      NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost",
    },
  },
});
