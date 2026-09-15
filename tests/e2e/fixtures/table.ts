import type { Locator, Page } from "@playwright/test";

export function moneyRows(page: Page): Locator {
  return page
    .getByRole("row")
    .filter({ hasText: "R$" })
    .filter({ hasNot: page.getByRole("rowheader") });
}

export function totalRow(page: Page): Locator {
  return page.getByRole("row").filter({ has: page.getByRole("rowheader") });
}
