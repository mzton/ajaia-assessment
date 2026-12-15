/**
 * The single source of truth for document permissions.
 * Every API route that touches a document goes through getAccess().
 */
export type Access = "owner" | "editor" | "viewer" | "none";

export type ShareRole = "viewer" | "editor";

export interface AccessUser {
  id: string;
}

export interface AccessDocument {
  ownerId: string;
  shares: ReadonlyArray<{ userId: string; role: ShareRole }>;
}

export function getAccess(
  user: AccessUser | null | undefined,
  doc: AccessDocument | null | undefined,
): Access {
  if (!user || !doc) return "none";
  if (doc.ownerId === user.id) return "owner";
  const share = doc.shares.find((s) => s.userId === user.id);
  if (!share) return "none";
  return share.role === "editor" ? "editor" : "viewer";
}

export const canRead = (a: Access) => a !== "none";
export const canWrite = (a: Access) => a === "owner" || a === "editor";
export const canManage = (a: Access) => a === "owner";
