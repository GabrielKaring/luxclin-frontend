import type { Page } from "@playwright/test";

export function trackWrites(page: Page, path: string): string[] {
  const calls: string[] = [];

  page.on("request", (req) => {
    if (req.method() === "GET") return;
    const { pathname } = new URL(req.url());
    if (pathname === path || pathname.startsWith(`${path}/`)) {
      calls.push(`${req.method()} ${pathname}`);
    }
  });

  return calls;
}
