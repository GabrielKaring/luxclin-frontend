import { test } from "@playwright/test";

export function tagFor(name: string): string {
  return `${name}-${test.info().testId}-${test.info().retry}`;
}
