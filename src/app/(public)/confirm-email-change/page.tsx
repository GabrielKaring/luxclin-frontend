import { Suspense } from "react";
import { ConfirmEmailChangeView } from "@/features/auth/components/ConfirmEmailChangeView";

export default function ConfirmEmailChangePage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <Suspense>
        <ConfirmEmailChangeView />
      </Suspense>
    </div>
  );
}
