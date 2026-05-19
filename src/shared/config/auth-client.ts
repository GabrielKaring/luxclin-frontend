// Autenticação gerenciada pelo Laravel Passport via /api/proxy/auth/*
// better-auth client reservado para uso futuro — só inicializa no browser.
import { createAuthClient } from "better-auth/react";

const isBrowser = typeof window !== "undefined";

export const authClient = isBrowser
  ? createAuthClient({
      baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    })
  : null;

export const signIn = authClient?.signIn ?? null;
export const signUp = authClient?.signUp ?? null;
export const signOut = authClient?.signOut ?? null;
export const useSession = authClient?.useSession ?? (() => ({ data: null, isPending: false }));
