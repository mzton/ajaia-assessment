import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { HttpError } from "@/lib/http";

/**
 * MOCK AUTH. The session is just a cookie holding a seeded user's id, set by
 * the "pick a user" login screen. There are no passwords. This is a deliberate
 * scope cut; see ARCHITECTURE.md.
 */
export const SESSION_COOKIE = "docs_uid";

export type SessionUser = { id: string; email: string; name: string };

export async function getSessionUser(): Promise<SessionUser | null> {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!id) return null;
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true },
  });
}

/** For API routes: the current user, or a 401. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "You are not signed in");
  return user;
}
