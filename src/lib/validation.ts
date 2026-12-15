import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";

/**
 * A Tiptap / ProseMirror JSON document. We check the envelope, not every node:
 * the editor renders only node types its schema knows, so unknown nodes are
 * dropped on load rather than executed. Output is typed for Prisma's Json column.
 */
export const tiptapDoc = z
  .object({
    type: z.literal("doc"),
    content: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .loose()
  .transform((d) => d as Prisma.InputJsonObject);

export const title = z
  .string()
  .trim()
  .max(200, "Title must be 200 characters or fewer")
  .transform((t) => t || "Untitled document");

export const createDocumentInput = z.object({
  title: title.optional(),
  content: tiptapDoc.optional(),
});

export const updateDocumentInput = z
  .object({
    title: title.optional(),
    content: tiptapDoc.optional(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined, {
    message: "Nothing to update",
  });

export const shareInput = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  role: z.enum(["viewer", "editor"]),
});

export const EMPTY_DOC = { type: "doc", content: [{ type: "paragraph" }] } as const;
