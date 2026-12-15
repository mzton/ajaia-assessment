import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handle, HttpError } from "@/lib/http";
import { convertUpload, MAX_IMPORT_BYTES } from "@/lib/import";
import { requireUser } from "@/lib/session";

/** POST multipart/form-data { file }: import .txt / .md / .docx as a new document. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_IMPORT_BYTES + 64 * 1024) throw new HttpError(413, "File is too large. The limit is 2 MB.");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "Expected a multipart form upload with a 'file' field");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "No file was uploaded");

  const { title, content } = await convertUpload(file.name, Buffer.from(await file.arrayBuffer()));
  const doc = await prisma.document.create({
    data: { title, content, ownerId: user.id },
    select: { id: true, title: true },
  });
  return NextResponse.json(doc, { status: 201 });
});
