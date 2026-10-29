import { Suspense } from "react";
import { AppointmentConfirmationView } from "@/features/appointment-confirmation/components/AppointmentConfirmationView";

export const metadata = { title: "Confirmar presença · Luxclin" };

export default function ConfirmAppointmentPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <Suspense>
        <AppointmentConfirmationView />
      </Suspense>
    </div>
  );
}
