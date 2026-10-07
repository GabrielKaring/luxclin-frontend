import { Suspense } from "react";
import { ConfirmEmailChangeView } from "@/features/auth/components/ConfirmEmailChangeView";

export default function ConfirmEmailChangePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <Suspense>
        <ConfirmEmailChangeView />
      </Suspense>
    </div>
  );
}
