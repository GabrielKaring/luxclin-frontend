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
}

export function AppLayout({
  children,
  counts,
  user,
  permissions,
  features,
  onLogout,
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
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar user={user} />
        <main className="flex-1 overflow-auto p-6 px-7">{children}</main>
      </div>
    </div>
  );
}
