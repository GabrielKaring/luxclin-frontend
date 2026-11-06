import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/shared/lib/utils";

interface BackToPatientLinkProps {
  patientId: string;
  label: string;
  className?: string;
}

export function BackToPatientLink({
  patientId,
  label,
  className,
}: Readonly<BackToPatientLinkProps>) {
  return (
    <Link
      href={`/patients/${encodeURIComponent(patientId)}`}
      className={cn(
        "inline-flex items-center gap-1.5 text-body-sm text-neutral-600 hover:text-neutral-800 pointer-coarse:min-h-11",
        className,
      )}
    >
      <ArrowLeft className="size-4" />
      {label}
    </Link>
  );
}
