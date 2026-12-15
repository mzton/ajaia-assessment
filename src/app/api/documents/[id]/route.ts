import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { loadDocument } from "@/lib/documents";
import { handle, readJson } from "@/lib/http";
import { requireUser } from "@/lib/session";
import { updateDocumentInput } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/** GET: any role with access (owner / editor / viewer). */
export const GET = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { doc, access } = await loadDocument((await params).id, user, "read");
  return NextResponse.json({
    id: doc.id,
    title: doc.title,
    content: doc.content,
    updatedAt: doc.updatedAt.toISOString(),
    owner: doc.owner,
    access,
  });
});

/**
 * PATCH: owner or editor. Title and/or content.
 * Conflict policy: last write wins (no real-time merge). See ARCHITECTURE.md.
 */
export const PATCH = handle(async (req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { doc } = await loadDocument((await params).id, user, "write");
  const input = updateDocumentInput.parse(await readJson(req));
  const updated = await prisma.document.update({
    where: { id: doc.id },
    data: {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.content !== undefined && { content: input.content }),
    },
    select: { id: true, title: true, updatedAt: true },
  });
  return NextResponse.json({ ...updated, updatedAt: updated.updatedAt.toISOString() });
});

/** DELETE: owner only. Shares cascade. */
export const DELETE = handle(async (_req: Request, { params }: Ctx) => {
  const user = await requireUser();
  const { doc } = await loadDocument((await params).id, user, "owner");
  await prisma.document.delete({ where: { id: doc.id } });
  return new NextResponse(null, { status: 204 });
});
