import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { loadDocument } from "@/lib/documents";
import { handle, HttpError } from "@/lib/http";
import { requireUser } from "@/lib/session";

type Ctx = { params: Promise<{ id: string; userId: string }> };

/** DELETE: owner revokes a user's access. */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { id, userId } = await params;
  const { doc } = await loadDocument(id, user, "owner");
  const { count } = await prisma.documentShare.deleteMany({
    where: { documentId: doc.id, userId },
  });
  if (count === 0) throw new HttpError(404, "That user doesn't have access to this document");
  return new NextResponse(null, { status: 204 });
});
