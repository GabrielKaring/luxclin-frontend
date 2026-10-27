interface LuxPageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  hero?: boolean;
}

export function LuxPageHeader({
  title,
  subtitle,
  actions,
  hero = false,
}: Readonly<LuxPageHeaderProps>) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <h1 className={hero ? "text-hero" : "text-h1"}>{title}</h1>
        {subtitle && <p className="text-body-sm text-neutral-600 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>}
    </div>
  );
}
