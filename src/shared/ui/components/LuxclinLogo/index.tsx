import { cn } from "@/shared/lib/utils";

const MARK_SIZES = {
  sm: "size-7",
  md: "size-8",
  lg: "size-10",
} as const;

const WORDMARK_SIZES = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-xl",
} as const;

type LuxclinLogoSize = keyof typeof MARK_SIZES;

interface LuxclinMarkProps {
  size?: LuxclinLogoSize;
  className?: string;
}

export function LuxclinMark({ size = "md", className }: Readonly<LuxclinMarkProps>) {
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label="Luxclin"
      className={cn(MARK_SIZES[size], "shrink-0", className)}
    >
      <rect width="100" height="100" rx="28" className="fill-primary-600" />
      <g className="fill-white" transform="translate(50 50) scale(0.795) translate(-48.5 -50.5)">
        <path d="M41 12C44.2 40 50.6 48 73 52C50.6 56 44.2 64 41 92C37.8 64 31.4 56 9 52C31.4 48 37.8 40 41 12Z" />
        <path d="M73 9C74.5 21.6 76.5 25.2 88 27C76.5 28.8 74.5 32.4 73 45C71.5 32.4 69.5 28.8 58 27C69.5 25.2 71.5 21.6 73 9Z" />
      </g>
    </svg>
  );
}

const WORDMARK_TONES = {
  default: { base: "text-neutral-900", accent: "text-primary-600" },
  inverse: { base: "text-ink-text", accent: "text-primary-200" },
} as const;

type LuxclinWordmarkTone = keyof typeof WORDMARK_TONES;

interface LuxclinWordmarkProps {
  size?: LuxclinLogoSize;
  tone?: LuxclinWordmarkTone;
  className?: string;
}

export function LuxclinWordmark({
  size = "md",
  tone = "default",
  className,
}: Readonly<LuxclinWordmarkProps>) {
  const colors = WORDMARK_TONES[tone];

  return (
    <span
      aria-hidden
      className={cn(
        WORDMARK_SIZES[size],
        "font-semibold tracking-brand leading-none",
        colors.base,
        className,
      )}
    >
      Lux<span className={colors.accent}>clin</span>
    </span>
  );
}
