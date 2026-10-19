import type { Metadata } from "next";
import { Providers } from "@/shared/providers";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Luxclin – Gestão de Clínicas Estéticas",
  description:
    "Plataforma SaaS B2B para modernizar a gestão operacional de clínicas estéticas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={fontVariables}
    >
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
