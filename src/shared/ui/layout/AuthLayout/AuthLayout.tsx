import { Lock, ShieldCheck } from "lucide-react";
import { EXTERNAL_LINK_PROPS, HELP_URL, PRIVACY_URL, TERMS_URL } from "@/shared/lib/legalLinks";
import { LuxclinMark, LuxclinWordmark } from "@/shared/ui/components/LuxclinLogo";

export interface AuthLayoutProps {
  quote: React.ReactNode;
  subtitle: React.ReactNode;
  topSlot?: React.ReactNode;
  copyrightYear: number;
  children: React.ReactNode;
}

const NEW_TAB_HINT_ID = "auth-layout-new-tab-hint";

const FOOTER_LINK =
  "font-medium text-neutral-600 underline-offset-4 hover:text-neutral-800 hover:underline";

export function AuthLayout({
  quote,
  subtitle,
  topSlot,
  copyrightYear,
  children,
}: Readonly<AuthLayoutProps>) {
  return (
    <div className="min-h-screen bg-white lg:grid lg:grid-cols-12">
      <aside className="hidden flex-col justify-between gap-12 bg-linear-to-b from-ink-soft to-ink to-70% px-12 py-10 text-ink-text lg:col-span-5 lg:flex">
        <div className="flex items-center gap-3">
          <LuxclinMark size="md" />
          <LuxclinWordmark tone="inverse" size="lg" />
        </div>

        <div className="space-y-4">
          <p className="text-quote max-w-105 text-balance [&_em]:not-italic [&_em]:text-primary-200">
            {quote}
          </p>
          <p className="text-lead max-w-100 text-pretty text-ink-muted">{subtitle}</p>
        </div>

        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-muted">
          <li className="flex items-center gap-1.5">
            <Lock aria-hidden className="size-3.5" />
            Dados criptografados
          </li>
          <li className="flex items-center gap-1.5">
            <ShieldCheck aria-hidden className="size-3.5" />
            Em conformidade com a LGPD
          </li>
        </ul>
      </aside>

      <div className="flex min-h-screen flex-col px-5 py-5 lg:col-span-7 lg:px-10 lg:py-8">
        <header className="text-body-sm flex min-h-9 items-center justify-end gap-2.5 text-neutral-600">
          <div className="mr-auto flex items-center gap-2 lg:hidden">
            <LuxclinMark size="sm" />
            <LuxclinWordmark size="md" />
          </div>
          {topSlot}
        </header>

        <main className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-100">{children}</div>
        </main>

        <footer className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-neutral-600">
          <span>© {copyrightYear} Luxclin</span>
          <a
            href={TERMS_URL}
            {...EXTERNAL_LINK_PROPS}
            aria-describedby={NEW_TAB_HINT_ID}
            className={FOOTER_LINK}
          >
            Termos
          </a>
          <a
            href={PRIVACY_URL}
            {...EXTERNAL_LINK_PROPS}
            aria-describedby={NEW_TAB_HINT_ID}
            className={FOOTER_LINK}
          >
            Privacidade
          </a>
          <a href={HELP_URL} className={FOOTER_LINK}>
            Ajuda
          </a>
          <span id={NEW_TAB_HINT_ID} hidden>
            Abre em nova aba
          </span>
        </footer>
      </div>
    </div>
  );
}
