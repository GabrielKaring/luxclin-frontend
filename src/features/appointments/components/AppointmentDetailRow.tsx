interface AppointmentDetailRowProps {
  icon: React.ReactNode;
  label: string;
  value?: string;
}

export function AppointmentDetailRow({ icon, label, value }: Readonly<AppointmentDetailRowProps>) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-neutral-400">{icon}</span>
      <dt className="text-neutral-500 w-28">{label}</dt>
      <dd className="text-neutral-800 flex-1">{value ?? "—"}</dd>
    </div>
  );
}
