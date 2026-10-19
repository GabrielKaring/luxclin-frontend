import "server-only";
import { BlockList, isIP } from "node:net";

const DEGRADED_WARNING_INTERVAL_MS = 5 * 60 * 1000;
const IPV4_MAPPED_PREFIX = "::ffff:";

const DEGRADED_REASONS = {
  missingHeader: "header x-forwarded-for ausente",
  invalidNearestHop: "hop mais próximo de x-forwarded-for não é um IP válido",
  internalNearestHop:
    "hop mais próximo de x-forwarded-for é loopback ou rede privada",
} as const;

type DegradedReason = keyof typeof DEGRADED_REASONS;

const internalNetworks = new BlockList();
internalNetworks.addSubnet("127.0.0.0", 8, "ipv4");
internalNetworks.addSubnet("10.0.0.0", 8, "ipv4");
internalNetworks.addSubnet("172.16.0.0", 12, "ipv4");
internalNetworks.addSubnet("192.168.0.0", 16, "ipv4");
internalNetworks.addSubnet("169.254.0.0", 16, "ipv4");
internalNetworks.addAddress("::1", "ipv6");
internalNetworks.addSubnet("fc00::", 7, "ipv6");
internalNetworks.addSubnet("fe80::", 10, "ipv6");

let lastDegradedWarningAt: number | null = null;

function warnDegraded(reason: DegradedReason): void {
  const now = Date.now();

  if (
    lastDegradedWarningAt !== null &&
    now - lastDegradedWarningAt < DEGRADED_WARNING_INTERVAL_MS
  ) {
    return;
  }

  lastDegradedWarningAt = now;

  console.warn(
    `[client-ip] camada de proteção por origem degradada: ${DEGRADED_REASONS[reason]}. Ver docs/arquitetura/02-bff-proxy-api.md`,
  );
}

function isInternalAddress(ip: string): boolean {
  const lowered = ip.toLowerCase();

  if (lowered.startsWith(IPV4_MAPPED_PREFIX)) {
    const embedded = lowered.slice(IPV4_MAPPED_PREFIX.length);

    if (isIP(embedded) === 4) return internalNetworks.check(embedded, "ipv4");
  }

  return internalNetworks.check(ip, isIP(ip) === 6 ? "ipv6" : "ipv4");
}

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

  if (!chain) {
    warnDegraded("missingHeader");
    return null;
  }

  const hops = chain
    .split(",")
    .map((hop) => withoutPort(hop.trim()))
    .filter(Boolean);

  const nearest = hops.at(-1);

  if (!nearest || isIP(nearest) === 0) {
    warnDegraded("invalidNearestHop");
    return null;
  }

  if (process.env.NODE_ENV === "production" && isInternalAddress(nearest)) {
    warnDegraded("internalNearestHop");
  }

  return nearest;
}
