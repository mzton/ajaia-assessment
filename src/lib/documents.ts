import { prisma } from "@/lib/db";
import { canManage, canWrite, getAccess, type Access } from "@/lib/access";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/session";

export type Need = "read" | "write" | "owner";

/**
 * Loads a document and enforces permissions in one place.
 * 404 if it doesn't exist; 403 if the user's access is insufficient for `need`.
 */
export async function loadDocument(id: string, user: SessionUser, need: Need) {
  const doc = await prisma.document.findUnique({
    where: { id },
    include: {
      shares: { select: { userId: true, role: true } },
      owner: { select: { id: true, name: true, email: true } },
    },
  });
  if (!doc) throw new HttpError(404, "Document not found");

  const access: Access = getAccess(user, doc);
  if (access === "none") throw new HttpError(403, "You don't have access to this document");
  if (need === "write" && !canWrite(access))
    throw new HttpError(403, "You have view-only access to this document");
  if (need === "owner" && !canManage(access))
    throw new HttpError(403, "Only the document owner can do that");

  return { doc, access };
}

export async function listDocumentsForUser(userId: string) {
  const [owned, shares] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: userId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, updatedAt: true, _count: { select: { shares: true } } },
    }),
    prisma.documentShare.findMany({
      where: { userId },
      orderBy: { document: { updatedAt: "desc" } },
      select: {
        role: true,
        document: {
          select: {
            id: true,
            title: true,
            updatedAt: true,
            owner: { select: { name: true, email: true } },
          },
        },
      },
    }),
  ]);

  return {
    owned: owned.map((d) => ({
      id: d.id,
      title: d.title,
      updatedAt: d.updatedAt.toISOString(),
      shareCount: d._count.shares,
    })),
    shared: shares.map((s) => ({
      id: s.document.id,
      title: s.document.title,
      updatedAt: s.document.updatedAt.toISOString(),
      role: s.role,
      owner: s.document.owner,
    })),
  };
}

export type DocumentLists = Awaited<ReturnType<typeof listDocumentsForUser>>;
