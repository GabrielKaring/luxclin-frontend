export default async function PrivateLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      {/* Sidebar e Header serão montados aqui via @/shared/ui/layout */}
      <main className="flex-1">{children}</main>
    </div>
  );
}
