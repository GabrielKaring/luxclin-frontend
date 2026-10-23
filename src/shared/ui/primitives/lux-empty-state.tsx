import { FileText, SearchX, Sparkles } from "lucide-react";
import { Button } from "./button";
import { LuxIconTile } from "./lux-icon-tile";
import { LuxclinSparkle } from "./lux-sparkle";

export type LuxEmptyStateVariant = "first-use" | "all-clear" | "no-results";

interface EmptyStateText {
  title: string;
  message?: string;
}

interface WithIconAndAction extends EmptyStateText {
  icon?: React.ReactNode;
  action?: React.ReactNode;
}

interface ClassicProps extends WithIconAndAction {
  variant?: undefined;
}

interface FirstUseProps extends WithIconAndAction {
  variant: "first-use";
}

interface AllClearProps extends EmptyStateText {
  variant: "all-clear";
  stat?: { value: React.ReactNode; label: string };
}

interface NoResultsProps extends WithIconAndAction {
  variant: "no-results";
  onClearSearch?: () => void;
}

type LuxEmptyStateProps = ClassicProps | FirstUseProps | AllClearProps | NoResultsProps;

const MESSAGE = "text-body-sm text-neutral-600 max-w-80";

function BrandMotif() {
  return (
    <svg aria-hidden viewBox="0 0 120 80" className="absolute inset-0 size-full">
      <ellipse cx="60" cy="42" rx="58" ry="36" className="fill-brand-soft" />
      <ellipse cx="42" cy="26" rx="20" ry="10" className="fill-white/35" />
    </svg>
  );
}

function FirstUse({ icon, title, message, action }: Readonly<FirstUseProps>) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 gap-2">
      <div className="relative mb-2 flex h-20 w-30 items-center justify-center">
        <BrandMotif />
        <LuxIconTile icon={icon ?? <Sparkles />} size="lg" className="relative" />
      </div>
      <h3 className="text-h2 text-neutral-900 max-w-96">{title}</h3>
      {message && <p className={MESSAGE}>{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function AllClear({ title, message, stat }: Readonly<AllClearProps>) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-6 gap-2">
      <LuxclinSparkle className="size-8 text-brand mb-2" />
      <h3 className="text-h2 text-neutral-900">{title}</h3>
      {message && <p className={MESSAGE}>{message}</p>}
      {stat && (
        <p className="mt-2 flex flex-col items-center gap-1">
          <span className="text-stat lux-num">{stat.value}</span>
          <span className="text-caption">{stat.label}</span>
        </p>
      )}
    </div>
  );
}

function NoResults({ icon, title, message, action, onClearSearch }: Readonly<NoResultsProps>) {
  const clear = onClearSearch && (
    <Button variant="outline" size="sm" onClick={onClearSearch}>
      Limpar busca
    </Button>
  );
  const footer = action ?? clear;

  return (
    <div className="flex flex-col items-center justify-center text-center py-8 px-6 gap-1.5">
      <span aria-hidden className="text-neutral-500 mb-1 [&_svg]:size-icon-lg">
        {icon ?? <SearchX />}
      </span>
      <h3 className="text-body font-semibold">{title}</h3>
      {message && <p className={MESSAGE}>{message}</p>}
      {footer && <div className="mt-3">{footer}</div>}
    </div>
  );
}

function Classic({ icon, title, message, action }: Readonly<ClassicProps>) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 gap-2">
      <div className="flex items-center justify-center size-14 rounded-full bg-neutral-100 text-neutral-500 mb-2">
        {icon ?? <FileText className="size-6" />}
      </div>
      <h3 className="text-body font-semibold">{title}</h3>
      {message && <p className={MESSAGE}>{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LuxEmptyState(props: Readonly<LuxEmptyStateProps>) {
  switch (props.variant) {
    case "first-use":
      return <FirstUse {...props} />;
    case "all-clear":
      return <AllClear {...props} />;
    case "no-results":
      return <NoResults {...props} />;
    default:
      return <Classic {...props} />;
  }
}
