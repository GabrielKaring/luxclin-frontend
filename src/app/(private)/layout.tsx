import { AppLayout } from "@/shared/ui/layout/AppLayout";

export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppLayout
      user={{ name: "Gabriel Karing", role: "Administrador" }}
    >
      {children}
    </AppLayout>
  );
}
