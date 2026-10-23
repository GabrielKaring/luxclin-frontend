import Link from "next/link";

interface AuthSwitchLinkProps {
  prompt?: string;
  href: string;
  children: React.ReactNode;
}

export function AuthSwitchLink({ prompt, href, children }: Readonly<AuthSwitchLinkProps>) {
  return (
    <span>
      {prompt && `${prompt} `}
      <Link
        href={href}
        className="font-semibold text-action underline-offset-4 hover:underline"
      >
        {children}
      </Link>
    </span>
  );
}
