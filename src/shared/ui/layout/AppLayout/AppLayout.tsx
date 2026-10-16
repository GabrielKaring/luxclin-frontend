import { MobileNav } from "./MobileNav";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import type { NavFeatures } from "./nav-config";

interface AppLayoutProps {
  children: React.ReactNode;
  counts?: Record<string, number>;
  user?: { name: string; role: string; avatarSrc?: string };
  permissions?: readonly string[];
  features?: NavFeatures;
  onLogout?: () => void | Promise<void>;
  help?: React.ReactNode;
  notice?: React.ReactNode;
}

export function AppLayout({
  children,
  counts,
  user,
  permissions,
  features,
  onLogout,
  help,
  notice,
}: Readonly<AppLayoutProps>) {
  return (
    <div className="flex h-screen overflow-hidden bg-neutral-50">
      <Sidebar
        counts={counts}
        user={user}
        permissions={permissions}
        features={features}
        onLogout={onLogout}
      />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          user={user}
          help={help}
          menu={
            <MobileNav
              counts={counts}
              user={user}
              permissions={permissions}
              features={features}
              onLogout={onLogout}
            />
          }
        />
        {notice}
        <main className="flex-1 overflow-auto p-4 lg:p-6 lg:px-7">{children}</main>
      </div>
    </div>
  );
}
