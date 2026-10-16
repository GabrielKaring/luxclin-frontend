import { apiUrl } from "@/shared/lib/api-url";

export function register(): void {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  try {
    apiUrl();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
