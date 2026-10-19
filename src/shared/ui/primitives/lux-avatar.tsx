import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/primitives/avatar";
import { initials } from "@/shared/lib/utils";

const AVATAR_COLORS = [
  "var(--color-avatar-1)",
  "var(--color-avatar-2)",
  "var(--color-avatar-3)",
  "var(--color-avatar-4)",
  "var(--color-avatar-5)",
  "var(--color-avatar-6)",
  "var(--color-avatar-7)",
  "var(--color-avatar-8)",
];

export function avatarColor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)!) % 1_000_003;

  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

type AvatarSize = "sm" | "md" | "lg" | "xl";

interface LuxAvatarProps {
  name: string;
  src?: string;
  color?: string;
  size?: AvatarSize;
}

const sizes: Record<AvatarSize, string> = {
  sm: "size-7 text-xs",
  md: "size-9 text-sm",
  lg: "size-12 text-base",
  xl: "size-16 text-lg",
};

export function LuxAvatar({ name, src, color, size = "md" }: Readonly<LuxAvatarProps>) {
  return (
    <Avatar className={sizes[size]}>
      {src && <AvatarImage src={src} alt={name} />}
      <AvatarFallback
        className="text-white font-semibold"
        style={{ background: color ?? "var(--color-primary-600)" }}
      >
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
