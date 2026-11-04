import type { Metadata } from "next";
import { headers } from "next/headers";
import { NONCE_HEADER } from "@/shared/lib/content-security-policy";
import { Providers } from "@/shared/providers";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Luxclin – Gestão de Clínicas Estéticas",
  description:
    "Plataforma SaaS B2B para modernizar a gestão operacional de clínicas estéticas.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;

  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={fontVariables}
    >
      <body className="antialiased">
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
