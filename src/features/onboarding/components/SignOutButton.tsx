import { LogOut } from "lucide-react";
import { Button } from "@/shared/ui";

export type SignOutAction = () => Promise<void>;

export function SignOutButton({ onSignOut }: Readonly<{ onSignOut: SignOutAction }>) {
  return (
    <form action={onSignOut}>
      <Button type="submit" variant="ghost" size="sm">
        <LogOut className="size-4" />
        Sair
      </Button>
    </form>
  );
}
