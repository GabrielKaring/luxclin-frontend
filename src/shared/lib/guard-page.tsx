import "server-only";
import type { ReactElement, ReactNode } from "react";
import { can } from "@/shared/lib/can";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import { requireSession } from "@/shared/lib/require-session";
import type { PermissionKey } from "@/shared/types/permission";
import {
  LuxAccessDenied,
  LuxAccessUnconfirmed,
  LuxPageHeader,
  LuxProfileUnavailable,
} from "@/shared/ui";

interface GuardPageOptions {
  title: string;
  permission: PermissionKey;
  deniedMessage: string;
  render: (user: CurrentUser) => ReactElement;
}

function blocked(title: string, notice: ReactNode) {
  return (
    <div>
      <LuxPageHeader title={title} />
      {notice}
    </div>
  );
}

export async function guardPage({
  title,
  permission,
  deniedMessage,
  render,
}: Readonly<GuardPageOptions>): Promise<ReactElement> {
  const result = await requireSession();

  if (result.status === "forbidden") return blocked(title, <LuxAccessUnconfirmed />);

  if (result.status === "unavailable") return blocked(title, <LuxProfileUnavailable />);

  if (!can(result.user.permissions, permission)) {
    return blocked(title, <LuxAccessDenied message={deniedMessage} />);
  }

  return render(result.user);
}
