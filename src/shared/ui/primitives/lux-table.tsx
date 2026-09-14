import { cn } from "@/shared/lib/utils";

export function LuxTable({
  label,
  children,
  className,
}: Readonly<{ label: string; children: React.ReactNode; className?: string }>) {
  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white shadow-sm">
      <table aria-label={label} className={cn("w-full text-body-sm", className)}>
        {children}
      </table>
    </div>
  );
}

export function LuxTh({
  children,
  className,
}: Readonly<{ children?: React.ReactNode; className?: string }>) {
  return (
    <th
      scope="col"
      className={cn(
        "text-h3 whitespace-nowrap border-b border-neutral-200 bg-neutral-50 px-4 py-2.5 text-left",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function LuxTr({
  children,
  className,
}: Readonly<{ children: React.ReactNode; className?: string }>) {
  return (
    <tr className={cn("border-b border-neutral-100 transition-colors last:border-0", className)}>
      {children}
    </tr>
  );
}

export function LuxTd({
  children,
  colSpan,
  className,
}: Readonly<{ children?: React.ReactNode; colSpan?: number; className?: string }>) {
  return (
    <td colSpan={colSpan} className={cn("px-4 py-3 align-middle", className)}>
      {children}
    </td>
  );
}
