import StarterKit from "@tiptap/starter-kit";

/**
 * Shared by the browser editor and the server-side importer so that imported
 * HTML is normalised to exactly the node types the editor can render.
 * StarterKit v3 already includes Underline.
 */
export const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false },
  }),
];
