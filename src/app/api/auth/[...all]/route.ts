// Autenticação gerenciada pelo Laravel Passport via /api/proxy/auth/*
// Este handler better-auth está desabilitado até a integração ser configurada com adapter de banco.
import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({ error: "Not implemented" }, { status: 501 });
}

export function POST() {
  return NextResponse.json({ error: "Not implemented" }, { status: 501 });
}
