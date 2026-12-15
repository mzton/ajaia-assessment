import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { loginAs } from "@/app/actions";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  // Reading the session also makes this page render per request (the user list
  // must come from the live database, never a build-time snapshot).
  const [current, users, params] = await Promise.all([
    getSessionUser(),
    prisma.user.findMany({ orderBy: { email: "asc" }, select: { id: true, name: true, email: true } }),
    searchParams,
  ]);

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight">Docs Lite</h1>
        <p className="mt-1 text-sm text-muted">Choose an account to continue.</p>

        <div
          role="note"
          className="mt-6 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          <strong>Mock login.</strong> There are no passwords: pick a seeded user. Real
          authentication is intentionally out of scope for this exercise.
        </div>

        {params.error && (
          <p className="mt-4 text-sm text-red-700">That account no longer exists. Pick another.</p>
        )}

        {users.length === 0 ? (
          <p className="mt-6 text-sm text-red-700">
            No users found. Run <code>npm run db:seed</code> against this database.
          </p>
        ) : (
          <ul className="mt-6 space-y-2">
            {users.map((u) => (
              <li key={u.id}>
                <form action={loginAs}>
                  <input type="hidden" name="userId" value={u.id} />
                  <button
                    type="submit"
                    className="flex w-full items-center gap-3 rounded-md border border-line bg-white px-4 py-3 text-left transition hover:border-accent hover:shadow-sm focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8e4da] text-sm font-semibold">
                      {u.name[0]}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium">
                        {u.name}
                        {current?.id === u.id && (
                          <span className="ml-2 text-xs font-normal text-muted">(current)</span>
                        )}
                      </span>
                      <span className="block truncate text-sm text-muted">{u.email}</span>
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
