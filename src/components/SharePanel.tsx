"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, jsonInit } from "@/lib/client-api";

type Person = { id: string; name: string; email: string };
type Share = Person & { role: "viewer" | "editor" };

export function SharePanel({ documentId, onClose }: { documentId: string; onClose: () => void }) {
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"viewer" | "editor">("editor");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api<{ shares: Share[] }>(`/api/documents/${documentId}/shares`)
      .then((r) => setShares(r.shares))
      .catch((e) => setError((e as Error).message));
  }, [documentId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function share(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const r = await api<{ shares: Share[] }>(
        `/api/documents/${documentId}/shares`,
        jsonInit("POST", { email, role }),
      );
      setShares(r.shares);
      toast.success(`Shared with ${email.trim()} as ${role}`);
      setEmail("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function revoke(person: Share) {
    try {
      await api(`/api/documents/${documentId}/shares/${person.id}`, { method: "DELETE" });
      setShares((s) => s?.filter((x) => x.id !== person.id) ?? null);
      toast.success(`Removed ${person.email}`);
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-start justify-center bg-black/30 px-4 pt-24" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="w-full max-w-md rounded-lg border border-line bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="share-title" className="text-lg font-semibold">
            Share document
          </h2>
          <button type="button" onClick={onClose} className="rounded px-2 py-1 text-muted hover:bg-black/5" aria-label="Close">
            ✕
          </button>
        </div>

        <form onSubmit={share} className="mt-4 flex gap-2">
          <input
            type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            placeholder="bob@example.com"
            aria-label="Email address"
            aria-invalid={!!error}
            aria-describedby={error ? "share-error" : undefined}
            className="min-w-0 flex-1 rounded-md border border-line px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "viewer" | "editor")}
            aria-label="Permission"
            className="rounded-md border border-line px-2 py-2 text-sm"
          >
            <option value="editor">Can edit</option>
            <option value="viewer">View only</option>
          </select>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {submitting ? "…" : "Share"}
          </button>
        </form>
        {error && (
          <p id="share-error" role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <p className="mt-2 text-xs text-muted">Seeded accounts: alice@example.com, bob@example.com, carol@example.com</p>

        <h3 className="mt-5 text-sm font-semibold text-muted">People with access</h3>
        {shares === null ? (
          <p className="mt-2 text-sm text-muted">Loading…</p>
        ) : shares.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Only you. Share it with someone above.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {shares.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{s.name}</span>
                  <span className="block truncate text-muted">{s.email}</span>
                </span>
                <span className="text-muted">{s.role === "editor" ? "Can edit" : "View only"}</span>
                <button type="button" onClick={() => revoke(s)} className="rounded px-2 py-1 text-muted hover:bg-red-50 hover:text-red-700">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
