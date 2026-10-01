import { z } from "zod";

const UUID = z.string().uuid();

export function isUuid(value: unknown): value is string {
  return UUID.safeParse(value).success;
}
