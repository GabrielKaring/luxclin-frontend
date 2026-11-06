import { RouteContent } from "@/shared/ui";

export default function PublicTemplate({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <RouteContent>{children}</RouteContent>;
}
