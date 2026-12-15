import Link from "next/link";
import { logout } from "@/app/actions";
import type { SessionUser } from "@/lib/session";

export function AppHeader({ user, children }: { user: SessionUser; children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">
        <Link href="/" className="font-semibold tracking-tight">
          Docs Lite
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-muted sm:inline" title={user.email}>
            {user.name} <span className="text-xs">(mock login)</span>
          </span>
          <form action={logout}>
            <button type="submit" className="rounded px-2 py-1 text-muted hover:bg-black/5 hover:text-foreground">
              Switch user
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
