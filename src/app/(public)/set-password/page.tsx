import { Suspense } from "react";
import { SetPasswordForm } from "@/features/auth/components/SetPasswordForm";

export default function SetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <Suspense>
        <SetPasswordForm />
      </Suspense>
    </div>
  );
}
