import { z } from "zod";

const UUID = z.guid();

export function isUuid(value: unknown): value is string {
  return UUID.safeParse(value).success;
}
