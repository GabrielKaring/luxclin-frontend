import { cn } from "@/shared/lib/utils";

const SPARKLE_PATHS = [
  "M41 12C44.2 40 50.6 48 73 52C50.6 56 44.2 64 41 92C37.8 64 31.4 56 9 52C31.4 48 37.8 40 41 12Z",
  "M73 9C74.5 21.6 76.5 25.2 88 27C76.5 28.8 74.5 32.4 73 45C71.5 32.4 69.5 28.8 58 27C69.5 25.2 71.5 21.6 73 9Z",
] as const;

export function SparklePaths() {
  return (
    <>
      {SPARKLE_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </>
  );
}

export function LuxclinSparkle({ className }: Readonly<{ className?: string }>) {
  return (
    <svg viewBox="9 9 79 83" aria-hidden className={cn("shrink-0 fill-current", className)}>
      <SparklePaths />
    </svg>
  );
}
