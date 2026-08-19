import { requireSession } from "@/shared/lib/require-session";
import { MyProfileView } from "@/features/client-portal/components/MyProfileView";

export default async function ClientPortalProfilePage() {
  const result = await requireSession();

  if (result.status !== "ok") return null;

  return <MyProfileView name={result.user.name} email={result.user.email} />;
}
