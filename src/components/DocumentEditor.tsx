"use client";

import Link from "next/link";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { Placeholder } from "@tiptap/extensions";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { Access } from "@/lib/access";
import { api, ApiError, jsonInit } from "@/lib/client-api";
import { extensions } from "@/lib/tiptap-extensions";
import { RoleBadge } from "./Dashboard";
import { SharePanel } from "./SharePanel";
import { Toolbar } from "./Toolbar";

type Doc = {
  id: string;
  title: string;
  content: object;
  updatedAt: string;
  owner: { id: string; name: string; email: string };
};

type SaveStatus = "saved" | "dirty" | "saving" | "error";
type Pending = { title?: string; content?: JSONContent };

const AUTOSAVE_DELAY_MS = 1000;

export function DocumentEditor({ doc, access }: { doc: Doc; access: Exclude<Access, "none"> }) {
  const canEdit = access === "owner" || access === "editor";
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [lastSaved, setLastSaved] = useState(doc.updatedAt);
  const [shareOpen, setShareOpen] = useState(false);

  // Autosave machinery: changes accumulate in `pending`, are flushed ~1s after
  // the last keystroke, and at most one request is in flight at a time.
  const pending = useRef<Pending>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef(false);
  const stopped = useRef(false); // e.g. access revoked mid-session
  const flushRef = useRef<() => Promise<void>>(async () => {});

  const schedule = useCallback((delay: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), delay);
  }, []);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (inFlight.current || stopped.current) return;
    const body = pending.current;
    if (body.title === undefined && body.content === undefined) return;

    pending.current = {};
    inFlight.current = true;
    setStatus("saving");
    try {
      const res = await api<{ updatedAt: string }>(`/api/documents/${doc.id}`, jsonInit("PATCH", body));
      setLastSaved(res.updatedAt);
      const more = pending.current.title !== undefined || pending.current.content !== undefined;
      setStatus(more ? "dirty" : "saved");
    } catch (e) {
      // Put the unsaved changes back (newer edits win over the failed ones).
      pending.current = { ...body, ...pending.current };
      setStatus("error");
      const err = e as ApiError;
      if (err.status === 401 || err.status === 403 || err.status === 404) {
        stopped.current = true;
        toast.error(`Changes can't be saved: ${err.message}`);
      } else {
        toast.error(`Save failed: ${err.message}. Retrying…`);
        schedule(3000);
      }
    } finally {
      inFlight.current = false;
      const more = pending.current.title !== undefined || pending.current.content !== undefined;
      if (more && !stopped.current && !timer.current) schedule(AUTOSAVE_DELAY_MS);
    }
  }, [doc.id, schedule]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const queue = useCallback(
    (change: Pending) => {
      if (stopped.current) return;
      pending.current = { ...pending.current, ...change };
      setStatus("dirty");
      schedule(AUTOSAVE_DELAY_MS);
    },
    [schedule],
  );

  const editor = useEditor({
    extensions: [
      ...extensions,
      Placeholder.configure({ placeholder: canEdit ? "Start writing…" : "This document is empty." }),
    ],
    content: doc.content as JSONContent,
    editable: canEdit,
    immediatelyRender: false, // required with SSR
    onUpdate: ({ editor: e }) => queue({ content: e.getJSON() }),
    editorProps: {
      attributes: { "aria-label": "Document body", class: "tiptap" },
    },
  });

  // Warn before leaving with unsaved changes; flush when the tab is hidden.
  useEffect(() => {
    const hasUnsaved = () =>
      inFlight.current || pending.current.title !== undefined || pending.current.content !== undefined;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsaved() && !stopped.current) {
        void flush();
        e.preventDefault();
      }
    };
    const onHidden = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onHidden);
      void flush(); // in-app navigation away
    };
  }, [flush]);

  return (
    <main className="flex-1">
      <div className="sticky top-14 z-10 border-b border-line bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
          <Link href="/" className="text-sm text-muted hover:text-foreground" aria-label="Back to documents">
            ← Documents
          </Link>
          {canEdit && editor ? (
            <Toolbar editor={editor} />
          ) : (
            <span className="text-sm text-muted">
              {canEdit ? "" : "You have view-only access. Ask the owner for edit access."}
            </span>
          )}
          <div className="ml-auto flex items-center gap-3">
            <SaveIndicator status={status} lastSaved={lastSaved} canEdit={canEdit} />
            <RoleBadge role={access} />
            {access === "owner" && (
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:brightness-110"
              >
                Share
              </button>
            )}
          </div>
        </div>
      </div>

      <article className="mx-auto max-w-3xl px-4 pb-24 pt-8">
        <div className="rounded-lg border border-line bg-white px-6 py-8 shadow-sm sm:px-14 sm:py-12">
          <input
            value={title}
            readOnly={!canEdit}
            onChange={(e) => {
              setTitle(e.target.value);
              queue({ title: e.target.value });
            }}
            onBlur={() => {
              if (!title.trim()) setTitle("Untitled document");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                editor?.commands.focus("start");
              }
            }}
            maxLength={200}
            aria-label="Document title"
            placeholder="Untitled document"
            className="w-full bg-transparent text-3xl font-bold tracking-tight outline-none placeholder:text-stone-300"
          />
          <p className="mb-6 mt-1 text-xs text-muted">
            Owned by {access === "owner" ? "you" : doc.owner.name}
          </p>
          {editor ? (
            <EditorContent editor={editor} />
          ) : (
            <div className="min-h-[60vh] animate-pulse rounded bg-stone-100" aria-label="Loading editor" />
          )}
        </div>
      </article>

      {shareOpen && <SharePanel documentId={doc.id} onClose={() => setShareOpen(false)} />}
    </main>
  );
}

function SaveIndicator({ status, lastSaved, canEdit }: { status: SaveStatus; lastSaved: string; canEdit: boolean }) {
  if (!canEdit) return null;
  const text = {
    saved: `Saved ${new Date(lastSaved).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`,
    dirty: "Unsaved changes",
    saving: "Saving…",
    error: "Not saved",
  }[status];
  const color = status === "error" ? "text-red-700" : status === "saved" ? "text-muted" : "text-amber-700";
  return (
    <span className={`text-sm tabular-nums ${color}`} role="status" aria-live="polite">
      {text}
    </span>
  );
}
