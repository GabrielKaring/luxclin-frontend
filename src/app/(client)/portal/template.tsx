import { RouteContent } from "@/shared/ui";

export default function ClientPortalTemplate({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <RouteContent>{children}</RouteContent>;
}
