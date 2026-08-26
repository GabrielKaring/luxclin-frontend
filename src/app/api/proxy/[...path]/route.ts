import { isIP } from "node:net";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAMES } from "@/shared/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const CLIENT_CONTROLLED_HEADERS = [
  "forwarded",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-port",
  "x-forwarded-prefix",
  "x-forwarded-proto",
  "x-real-ip",
  "cf-connecting-ip",
  "true-client-ip",
  "x-client-ip",
  "x-cluster-client-ip",
  "fastly-client-ip",
];

function withoutPort(hop: string): string {
  if (hop.startsWith("[")) {
    const end = hop.indexOf("]");
    return end === -1 ? hop : hop.slice(1, end);
  }

  const parts = hop.split(":");

  return parts.length === 2 ? parts[0] : hop;
}

function trustedClientIp(req: NextRequest): string | null {
  const chain = req.headers.get("x-forwarded-for");

  if (!chain) return null;

  const hops = chain
    .split(",")
    .map((hop) => withoutPort(hop.trim()))
    .filter(Boolean);

  const nearest = hops.at(-1);

  return nearest && isIP(nearest) !== 0 ? nearest : null;
}

async function handler(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const targetUrl = `${API_URL}/${path.join("/")}${req.nextUrl.search}`;

  const store = await cookies();
  const accessToken = store.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;

  const clientIp = trustedClientIp(req);

  const headers = new Headers(req.headers);
  headers.delete("host");

  for (const header of CLIENT_CONTROLLED_HEADERS) {
    headers.delete(header);
  }

  if (clientIp) {
    headers.set("x-forwarded-for", clientIp);
  }

  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(targetUrl, {
    method: req.method,
    headers,
    body: req.method !== "GET" && req.method !== "HEAD" ? req.body : undefined,
    // @ts-expect-error — duplex é obrigatório para streaming de body
    duplex: "half",
  });

  return new NextResponse(response.body, {
    status: response.status,
    headers: response.headers,
  });
}

export {
  handler as DELETE,
  handler as GET,
  handler as PATCH,
  handler as POST,
  handler as PUT,
};
