"use client";

import { useEditorState, type Editor } from "@tiptap/react";

type Item = {
  label: string;
  title: string;
  isActive: (e: Editor) => boolean;
  run: (e: Editor) => void;
  className?: string;
};

const groups: Item[][] = [
  [
    { label: "B", title: "Bold (Ctrl+B)", className: "font-bold", isActive: (e) => e.isActive("bold"), run: (e) => e.chain().focus().toggleBold().run() },
    { label: "I", title: "Italic (Ctrl+I)", className: "italic font-serif", isActive: (e) => e.isActive("italic"), run: (e) => e.chain().focus().toggleItalic().run() },
    { label: "U", title: "Underline (Ctrl+U)", className: "underline", isActive: (e) => e.isActive("underline"), run: (e) => e.chain().focus().toggleUnderline().run() },
  ],
  [
    { label: "H1", title: "Heading 1", isActive: (e) => e.isActive("heading", { level: 1 }), run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run() },
    { label: "H2", title: "Heading 2", isActive: (e) => e.isActive("heading", { level: 2 }), run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: "¶", title: "Normal text", isActive: (e) => e.isActive("paragraph"), run: (e) => e.chain().focus().setParagraph().run() },
  ],
  [
    { label: "• List", title: "Bulleted list", isActive: (e) => e.isActive("bulletList"), run: (e) => e.chain().focus().toggleBulletList().run() },
    { label: "1. List", title: "Numbered list", isActive: (e) => e.isActive("orderedList"), run: (e) => e.chain().focus().toggleOrderedList().run() },
  ],
];

const allItems = groups.flat();

export function Toolbar({ editor }: { editor: Editor }) {
  // Re-render only when the active formatting state changes.
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => allItems.map((i) => i.isActive(e)),
  });

  let index = 0;
  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-1">
      {groups.map((group, g) => (
        <div key={g} className="flex items-center gap-0.5 border-r border-line pr-1 last:border-r-0">
          {group.map((item) => {
            const on = active[index++];
            return (
              <button
                key={item.title}
                type="button"
                title={item.title}
                aria-label={item.title}
                aria-pressed={on}
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={() => item.run(editor)}
                className={`h-8 min-w-8 rounded px-2 text-sm transition ${item.className ?? ""} ${
                  on ? "bg-foreground text-background" : "text-foreground hover:bg-black/5"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
