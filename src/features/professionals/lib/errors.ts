import { HttpLoadError } from "@/shared/lib/http-error";

export function isForbidden(error: unknown): boolean {
  return error instanceof HttpLoadError && error.status === 403;
}
