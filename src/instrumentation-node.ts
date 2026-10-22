import { apiUrl } from "@/shared/lib/api-url";

export function exitWithoutApiUrl(): void {
  try {
    apiUrl();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
