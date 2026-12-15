import { generateJSON } from "@tiptap/html/server";
import mammoth from "mammoth";
import { marked } from "marked";
import { HttpError } from "@/lib/http";
import { extensions } from "@/lib/tiptap-extensions";

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const SUPPORTED_EXTENSIONS = [".txt", ".md", ".markdown", ".docx"] as const;

function extensionOf(filename: string) {
  const dot = filename.lastIndexOf(".");
  return dot === -1 ? "" : filename.slice(dot).toLowerCase();
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Plain text: blank lines separate paragraphs, single newlines become line breaks. */
export function textToHtml(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .filter((p) => p.trim())
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/**
 * Converts an uploaded file into a new document's title + Tiptap JSON.
 * Everything goes HTML -> Tiptap JSON through the same extensions the editor
 * uses, so unsupported content (images, tables, raw HTML) is dropped or
 * flattened instead of producing a document the editor can't render.
 */
export async function convertUpload(filename: string, bytes: Buffer) {
  const ext = extensionOf(filename);
  if (!(SUPPORTED_EXTENSIONS as readonly string[]).includes(ext)) {
    throw new HttpError(
      415,
      `Unsupported file type "${ext || filename}". Upload a .txt, .md or .docx file.`,
    );
  }
  if (bytes.byteLength > MAX_IMPORT_BYTES) {
    throw new HttpError(413, "File is too large. The limit is 2 MB.");
  }

  let html: string;
  if (ext === ".docx") {
    try {
      // mammoth drops underline by default; map it explicitly.
      html = (await mammoth.convertToHtml({ buffer: bytes }, { styleMap: ["u => u"] })).value;
    } catch {
      throw new HttpError(400, "Could not read that .docx file. Is it a valid Word document?");
    }
  } else {
    const text = bytes.toString("utf8");
    if (text.includes("\u0000")) throw new HttpError(400, "That file doesn't look like text.");
    html = ext === ".txt" ? textToHtml(text) : await marked.parse(text, { async: true });
  }

  const content = generateJSON(html || "<p></p>", extensions);
  const title = filename.slice(0, filename.length - ext.length).trim().slice(0, 200) || "Imported document";
  return { title, content };
}
