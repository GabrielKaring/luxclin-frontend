import { requireSession } from "@/shared/lib/require-session";
import { MyProfileView } from "@/features/client-portal/components/MyProfileView";
import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordForm";

export default async function ClientPortalProfilePage() {
  const result = await requireSession();

  if (result.status !== "ok") return null;

  return (
    <MyProfileView name={result.user.name} email={result.user.email}>
      <ChangePasswordForm />
    </MyProfileView>
  );
}
