export function RouteContent({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div data-slot="route-content">{children}</div>;
}
