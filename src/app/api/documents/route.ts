import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { listDocumentsForUser } from "@/lib/documents";
import { handle, readJson } from "@/lib/http";
import { requireUser } from "@/lib/session";
import { createDocumentInput, EMPTY_DOC } from "@/lib/validation";

/** GET /api/documents: { owned, shared } for the current user. */
export const GET = handle(async () => {
  const user = await requireUser();
  return NextResponse.json(await listDocumentsForUser(user.id));
});

/** POST /api/documents: create a document owned by the current user. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  const input = createDocumentInput.parse(await readJson(req));
  const doc = await prisma.document.create({
    data: {
      title: input.title ?? "Untitled document",
      content: input.content ?? EMPTY_DOC,
      ownerId: user.id,
    },
    select: { id: true, title: true },
  });
  return NextResponse.json(doc, { status: 201 });
});
