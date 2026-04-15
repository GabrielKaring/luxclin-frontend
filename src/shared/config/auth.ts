import { betterAuth } from "better-auth";

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.NEXTAUTH_URL ?? "http://localhost:3000",
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 dias
    updateAge: 60 * 60 * 24,      // renova a cada 24h
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
});
