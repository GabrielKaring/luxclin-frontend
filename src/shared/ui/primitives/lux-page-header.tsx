interface LuxPageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function LuxPageHeader({ title, subtitle, actions }: Readonly<LuxPageHeaderProps>) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-h1">{title}</h1>
        {subtitle && <p className="text-body-sm text-neutral-600 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
