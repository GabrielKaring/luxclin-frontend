import { RouteContent } from "@/shared/ui";

export default function PrivateTemplate({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <RouteContent>{children}</RouteContent>;
}
