import type { ClinicAccessStatus } from "@/shared/types/billing";
import { allowsReads, allowsWrites } from "./access-writes";

describe("allowsWrites", () => {
  it.each<[ClinicAccessStatus | null, boolean]>([
    ["trial", true],
    ["active", true],
    ["past_due", true],
    [null, true],
    ["trial_expired", false],
    ["suspended", false],
    ["canceled", false],
    ["blocked", false],
  ])("com a clínica em %s, permitir escrita é %s", (status, expected) => {
    expect(allowsWrites(status)).toBe(expected);
  });
});

describe("allowsReads", () => {
  it.each<[ClinicAccessStatus | null | undefined, boolean]>([
    ["active", true],
    ["trial_expired", true],
    ["suspended", true],
    ["canceled", true],
    [null, true],
    [undefined, true],
    ["blocked", false],
  ])("com a clínica em %s, permitir leitura é %s", (status, expected) => {
    expect(allowsReads(status)).toBe(expected);
  });
});
