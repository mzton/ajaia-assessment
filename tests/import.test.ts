import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { convertUpload, MAX_IMPORT_BYTES, textToHtml } from "@/lib/import";

const types = (doc: { content?: { type: string }[] }) => doc.content?.map((n) => n.type);

describe("file import", () => {
  it("converts Markdown headings, emphasis and lists into Tiptap JSON", async () => {
    const md = "# Title\n\nSome **bold** and *italic* text.\n\n- one\n- two\n\n1. first\n";
    const { title, content } = await convertUpload("notes.md", Buffer.from(md));
    expect(title).toBe("notes");
    expect(types(content)).toEqual(["heading", "paragraph", "bulletList", "orderedList"]);
    expect(JSON.stringify(content)).toContain('"type":"bold"');
    expect(JSON.stringify(content)).toContain('"type":"italic"');
  });

  it("turns plain text paragraphs into paragraphs and escapes HTML", async () => {
    const { content } = await convertUpload("a.txt", Buffer.from("Hello <b>world</b>\n\nSecond para"));
    expect(types(content)).toEqual(["paragraph", "paragraph"]);
    expect(JSON.stringify(content)).toContain("Hello <b>world</b>"); // literal text, not markup
    expect(JSON.stringify(content)).not.toContain('"type":"bold"');
  });

  it("drops content the editor can't render (scripts, images)", async () => {
    const md = 'Hi<script>alert(1)</script>\n\n![x](http://example.com/x.png)';
    const { content } = await convertUpload("x.md", Buffer.from(md));
    const json = JSON.stringify(content);
    expect(json).not.toContain("script");
    expect(json).not.toContain("image");
  });

  it("rejects unsupported file types with 415", async () => {
    await expect(convertUpload("photo.png", Buffer.from("x"))).rejects.toMatchObject({ status: 415 });
    await expect(convertUpload("noext", Buffer.from("x"))).rejects.toMatchObject({ status: 415 });
  });

  it("rejects files over 2 MB with 413", async () => {
    await expect(convertUpload("big.txt", Buffer.alloc(MAX_IMPORT_BYTES + 1, 97))).rejects.toMatchObject({
      status: 413,
    });
  });

  it("converts a real .docx (headings, bold, italic, underline)", async () => {
    const bytes = readFileSync(new URL("../samples/quarterly-plan.docx", import.meta.url));
    const { title, content } = await convertUpload("quarterly-plan.docx", bytes);
    expect(title).toBe("quarterly-plan");
    expect(types(content)).toEqual(["heading", "paragraph", "heading", "paragraph"]);
    const json = JSON.stringify(content);
    for (const mark of ["bold", "italic", "underline"]) expect(json).toContain(`"type":"${mark}"`);
  });

  it("rejects a corrupt .docx with 400", async () => {
    await expect(convertUpload("broken.docx", Buffer.from("not a zip"))).rejects.toMatchObject({ status: 400 });
  });

  it("textToHtml keeps single newlines as line breaks", () => {
    expect(textToHtml("a\nb\r\n\r\nc")).toBe("<p>a<br>b</p><p>c</p>");
  });
});
