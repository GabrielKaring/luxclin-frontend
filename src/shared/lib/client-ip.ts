import "server-only";
import { isIP } from "node:net";

function withoutPort(hop: string): string {
  if (hop.startsWith("[")) {
    const end = hop.indexOf("]");
    return end === -1 ? hop : hop.slice(1, end);
  }

  const parts = hop.split(":");

  return parts.length === 2 ? parts[0] : hop;
}

export function trustedClientIp(headers: Headers): string | null {
  const chain = headers.get("x-forwarded-for");

  if (!chain) return null;

  const hops = chain
    .split(",")
    .map((hop) => withoutPort(hop.trim()))
    .filter(Boolean);

  const nearest = hops.at(-1);

  return nearest && isIP(nearest) !== 0 ? nearest : null;
}
