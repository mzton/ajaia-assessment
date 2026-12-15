"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, jsonInit } from "@/lib/client-api";
import type { DocumentLists } from "@/lib/documents";

const ACCEPT = ".txt,.md,.markdown,.docx";
const MAX_BYTES = 2 * 1024 * 1024;

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function Dashboard({ lists }: { lists: DocumentLists }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<null | "create" | "import">(null);

  async function createDocument() {
    setBusy("create");
    try {
      const doc = await api<{ id: string }>("/api/documents", jsonInit("POST", {}));
      router.push(`/docs/${doc.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  }

  async function importFile(file: File) {
    // Fast client-side checks; the server enforces the same rules.
    if (!/\.(txt|md|markdown|docx)$/i.test(file.name)) {
      toast.error(`"${file.name}" isn't supported. Upload a .txt, .md or .docx file.`);
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error(`"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 2 MB.`);
      return;
    }
    setBusy("import");
    try {
      const body = new FormData();
      body.append("file", file);
      const doc = await api<{ id: string; title: string }>("/api/import", { method: "POST", body });
      toast.success(`Imported "${doc.title}"`);
      router.push(`/docs/${doc.id}`);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  }

  async function deleteDocument(id: string, title: string) {
    if (!confirm(`Delete "${title}"? This can't be undone, and anyone it's shared with loses access.`)) return;
    try {
      await api(`/api/documents/${id}`, { method: "DELETE" });
      toast.success(`Deleted "${title}"`);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-semibold tracking-tight">Documents</h1>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) importFile(f);
          }}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={busy !== null}
          className="rounded-md border border-line bg-white px-3 py-2 text-sm font-medium hover:border-foreground/30 disabled:opacity-50"
          title="Supported: .txt, .md, .docx (max 2 MB)"
        >
          {busy === "import" ? "Importing…" : "Import file"}
          <span className="ml-1.5 font-normal text-muted">.txt .md .docx · 2 MB</span>
        </button>
        <button
          type="button"
          onClick={createDocument}
          disabled={busy !== null}
          className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white hover:brightness-110 disabled:opacity-50"
        >
          {busy === "create" ? "Creating…" : "New document"}
        </button>
      </div>

      <section className="mt-8" aria-labelledby="mine">
        <h2 id="mine" className="text-sm font-semibold uppercase tracking-wide text-muted">
          My documents <span className="font-normal">({lists.owned.length})</span>
        </h2>
        {lists.owned.length === 0 ? (
          <p className="mt-3 rounded-md border border-dashed border-line px-4 py-6 text-sm text-muted">
            You don&apos;t have any documents yet. Create one or import a file.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-md border border-line bg-white">
            {lists.owned.map((d) => (
              <li key={d.id} className="group flex items-center gap-3 px-4 py-3 hover:bg-[#fbfaf7]">
                <Link href={`/docs/${d.id}`} className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{d.title}</span>
                  <span className="block text-xs text-muted">
                    Edited {formatDate(d.updatedAt)}
                    {d.shareCount > 0 && ` · Shared with ${d.shareCount} ${d.shareCount === 1 ? "person" : "people"}`}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => deleteDocument(d.id, d.title)}
                  className="rounded px-2 py-1 text-sm text-muted opacity-60 hover:bg-red-50 hover:text-red-700 group-hover:opacity-100 focus-visible:opacity-100"
                  aria-label={`Delete ${d.title}`}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10" aria-labelledby="shared">
        <h2 id="shared" className="text-sm font-semibold uppercase tracking-wide text-muted">
          Shared with me <span className="font-normal">({lists.shared.length})</span>
        </h2>
        {lists.shared.length === 0 ? (
          <p className="mt-3 rounded-md border border-dashed border-line px-4 py-6 text-sm text-muted">
            Nothing has been shared with you yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-md border border-line bg-white">
            {lists.shared.map((d) => (
              <li key={d.id}>
                <Link href={`/docs/${d.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-[#fbfaf7]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{d.title}</span>
                    <span className="block text-xs text-muted">
                      Owned by {d.owner.name} · Edited {formatDate(d.updatedAt)}
                    </span>
                  </span>
                  <RoleBadge role={d.role} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export function RoleBadge({ role }: { role: "owner" | "editor" | "viewer" }) {
  const styles = {
    owner: "bg-[#e8e4da] text-foreground",
    editor: "bg-blue-50 text-blue-800",
    viewer: "bg-stone-100 text-stone-700",
  }[role];
  const label = { owner: "Owner", editor: "Can edit", viewer: "View only" }[role];
  return <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${styles}`}>{label}</span>;
}
