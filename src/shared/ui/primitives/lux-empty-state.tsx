import { FileText } from "lucide-react";

interface LuxEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  message?: string;
  action?: React.ReactNode;
}

export function LuxEmptyState({ icon, title, message, action }: Readonly<LuxEmptyStateProps>) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 gap-2">
      <div className="flex items-center justify-center size-14 rounded-full bg-neutral-100 text-neutral-400 mb-2">
        {icon ?? <FileText className="size-6" />}
      </div>
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {message && <p className="text-body-sm text-neutral-600 max-w-[320px]">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
