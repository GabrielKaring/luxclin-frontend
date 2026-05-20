import { redirect } from "next/navigation";
import { getSession } from "@/shared/lib/get-session";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { accessToken } = await getSession();

  if (!accessToken) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen">
      {/* Sidebar e Header serão montados aqui via @/shared/ui/layout */}
      <main className="flex-1">{children}</main>
    </div>
  );
}
