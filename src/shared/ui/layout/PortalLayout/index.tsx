import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PortalNav } from "./PortalNav";

interface PortalLayoutProps {
  userName?: string;
  showNav?: boolean;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}


export function PortalLayout({
  userName,
  showNav,
  headerAction,
  children,
}: Readonly<PortalLayoutProps>) {
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-40 border-b border-neutral-200 bg-surface">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))]">
          <Link href="/portal" aria-label="Seu portal" className="flex shrink-0 items-center gap-2 text-primary-600 pointer-coarse:min-h-11 pointer-coarse:min-w-11">
            <ShieldCheck className="size-5 shrink-0" />
            <span className="text-h2 hidden sm:inline">Seu portal</span>
          </Link>
          <div className="flex min-w-0 items-center gap-3">
            {userName &&
              (showNav ? (
                <Link
                  href="/portal/profile"
                  className="text-body-sm truncate text-neutral-600 underline-offset-4 hover:text-neutral-800 hover:underline pointer-coarse:min-w-11 pointer-coarse:leading-11"
                >
                  {userName}
                </Link>
              ) : (
                <span className="text-body-sm truncate text-neutral-600">{userName}</span>
              ))}
            <div className="shrink-0">{headerAction}</div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl pt-6 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-10">
        {showNav && <PortalNav />}
        <main>{children}</main>
      </div>
    </div>
  );
}
