import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { loadDocument } from "@/lib/documents";
import { handle, HttpError, readJson } from "@/lib/http";
import { requireUser } from "@/lib/session";
import { shareInput } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

async function listShares(documentId: string) {
  const shares = await prisma.documentShare.findMany({
    where: { documentId },
    orderBy: { createdAt: "asc" },
    select: { role: true, user: { select: { id: true, name: true, email: true } } },
  });
  return shares.map((s) => ({ ...s.user, role: s.role }));
}

/** GET: who has access. Visible to anyone who can read the document. */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { doc } = await loadDocument((await params).id, user, "read");
  return NextResponse.json({ owner: doc.owner, shares: await listShares(doc.id) });
});

/** POST { email, role }: owner only. */
export const POST = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { doc } = await loadDocument((await params).id, user, "owner");
  const { email, role } = shareInput.parse(await readJson(req));

  const target = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!target) throw new HttpError(404, `No user found with email ${email}`);
  if (target.id === doc.ownerId) throw new HttpError(400, "You can't share a document with yourself");
  if (doc.shares.some((s) => s.userId === target.id))
    throw new HttpError(409, `This document is already shared with ${email}`);

  await prisma.documentShare.create({ data: { documentId: doc.id, userId: target.id, role } });
  return NextResponse.json({ shares: await listShares(doc.id) }, { status: 201 });
});
