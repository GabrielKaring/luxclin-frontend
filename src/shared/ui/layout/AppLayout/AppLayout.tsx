// Componente de layout da área privada (autenticada)
// Inclui Sidebar + Header dinâmicos por role

export function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      {/* <Sidebar /> */}
      <div className="flex flex-1 flex-col">
        {/* <Header /> */}
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
