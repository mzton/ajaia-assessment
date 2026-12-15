# Architecture & decisions

## What I prioritised, and why

With about 4 hours, I put the depth into the four required features (documents, the rich-text editor, sharing and file import) and made each one work end to end on a live deployment. I deployed early so deployment couldn't become a last-hour risk. Everything else was cut on purpose (list below).

Ranking:

1. **Correct permissions on the server.** Sharing is only meaningful if a viewer *cannot* write, even with `curl`. All access logic is one pure function, and it has the most tests.
2. **The editor feels solid.** Formatting survives a refresh, autosave is visible ("Saving… / Saved") and never runs two saves at once, and unsaved changes aren't lost when navigating away.
3. **Clear errors.** Every failure mode a reviewer is likely to try (sharing with yourself, an unknown email, a duplicate share, an unsupported file, a file that's too large, a viewer trying to write) gets a specific message and the right HTTP status.

## Stack

| Choice | Why |
| --- | --- |
| **Next.js 16 App Router** (TypeScript) | UI and API in one repo, free Vercel deploys. |
| **Tiptap 3** (StarterKit, which includes Underline) | Bold, italic, underline, headings and lists out of the box, with a JSON document model. |
| **Postgres on Neon + Prisma 7** | Vercel's filesystem is ephemeral, so SQLite would lose data. Neon's free tier needs no credit card. Prisma 7 uses the `pg` driver adapter. |
| **Zod** | One schema per request body, with errors mapped to 400s. |
| **Vitest** | Fast, TypeScript-native tests. |

`cacheComponents` (on by default in the Next 16 template) is **turned off**. Every page depends on the session cookie, and with Cache Components on, reading cookies outside a `<Suspense>` boundary is a build error. Classic per-request rendering is simpler and lower-risk here.

## Data model

```
User           (id, email unique, name)
Document       (id, title, content JSONB, ownerId → User, createdAt, updatedAt)
DocumentShare  (documentId → Document, userId → User, role viewer|editor, createdAt)
               primary key (documentId, userId)  → a user can be shared a document once
```

Deleting a document cascades to its shares. Ownership is a column, not a share row, so every document has exactly one owner, and that owner can't be "un-shared".

## Permissions

- `src/lib/access.ts` → `getAccess(user, doc)` returns `owner | editor | viewer | none`. It is pure, needs no database, and is unit-tested.
- `src/lib/documents.ts` → `loadDocument(id, user, need)` loads the document with its shares, calls `getAccess`, and throws **404** (missing), **403** (no access) or **403** (insufficient role for `need = read | write | owner`). Every document route goes through it.

| Action | owner | editor | viewer | none |
| --- | :-: | :-: | :-: | :-: |
| Read document, see who it's shared with | ✓ | ✓ | ✓ | 403 |
| Edit title / content | ✓ | ✓ | 403 | 403 |
| Share, revoke, delete | ✓ | 403 | 403 | 403 |

The UI mirrors this: viewers get a read-only editor with no toolbar, and only owners see **Share** and **Delete**. Hiding buttons is only for convenience; the server enforces every rule.

## API

| Method & path | Who | Notes |
| --- | --- | --- |
| `GET /api/documents` | signed in | `{ owned, shared }` for the dashboard |
| `POST /api/documents` | signed in | create (optional `title`, `content`) |
| `GET /api/documents/:id` | read | includes the caller's `access` |
| `PATCH /api/documents/:id` | write | `title` and/or `content`; body capped at 1 MB |
| `DELETE /api/documents/:id` | owner | |
| `GET /api/documents/:id/shares` | read | |
| `POST /api/documents/:id/shares` | owner | `{ email, role }` → 404 unknown user · 400 self · 409 already shared |
| `DELETE /api/documents/:id/shares/:userId` | owner | revoke |
| `POST /api/import` | signed in | multipart `file`: .txt/.md/.docx ≤ 2 MB → new document |

Errors are always `{ "error": "<human-readable message>" }`, and the UI shows them as toasts or inline messages.

## Editor, storage and autosave

- Content is stored as **Tiptap JSON** (`jsonb`), not HTML, so formatting round-trips exactly and the server never renders user HTML. The server validates only the envelope (`{ type: "doc", content: [...] }`). The editor's schema drops unknown node types when it loads.
- **Autosave:** edits accumulate into a pending patch and flush **1 s after the last keystroke**. At most one request is in flight; anything typed during a save goes out in the next one. If a save fails, the change is kept and retried after 3 s. On 401/403/404 (for example, access was revoked mid-session) saving stops and a toast explains why. Pending changes are also flushed when the tab is hidden or the user navigates away, and `beforeunload` warns if anything is still unsaved.

### Conflict policy: last write wins

There is **no real-time co-editing**. If two editors change the same document at the same time, each autosave replaces the stored title and/or content, and the last request to arrive wins. This is a known, accepted limitation for this scope. The next step would be optimistic concurrency: send the `updatedAt` you loaded and get a 409 if someone else saved in between, followed later by a CRDT (Yjs) for true co-editing.

## File import

`.txt` / `.md` / `.docx` → HTML → Tiptap JSON, **on the server** (`src/lib/import.ts`):

- `.txt`: blank lines become paragraphs and single newlines become line breaks (HTML-escaped).
- `.md`: `marked`.
- `.docx`: `mammoth`, with an explicit `u => u` style map because mammoth drops underline by default.
- HTML → JSON uses `@tiptap/html`'s server `generateJSON` with **the same extensions as the editor**, so the result is always something the editor can render. Scripts, images and tables are dropped or flattened.
- Limits: allowed extensions only (otherwise 415), 2 MB (413), and a binary or corrupt file gives 400. The button lists the supported types and the limit, and the client pre-checks them so the user gets an immediate message.

## Deliberate cuts

| Cut | Why |
| --- | --- |
| Real-time co-editing (Yjs/CRDT, presence) | The biggest single item. It needs a WebSocket service that Vercel functions can't host. Last-write-wins is documented instead. |
| Real authentication | Not what's being evaluated, and a password flow costs an hour. The mock login is labelled in the UI and the README. |
| Comments | A separate feature with its own data model and UI. It doesn't strengthen the core four. |
| Version history | Would need snapshot storage and a diff/restore UI. Last-write-wins plus autosave covers the basics. |
| Folders, search, pagination | Unnecessary at demo scale (a handful of documents per user). |
| Images and tables in documents | Need upload storage and extra editor extensions. Import drops them safely. |
| Changing a share's role in place | Revoke and re-share does the same thing. Saved about 10 minutes. |
| Export (PDF/.docx) | Not required. |

## Known limitations

- **The mock session cookie is forgeable**: anyone can set `docs_uid` to another user's id. This is acceptable only because auth is explicitly mocked. A real implementation would use signed or encrypted sessions (e.g. Auth.js).
- A 403 vs 404 reveals whether a document id exists. Ids are unguessable cuids, so the risk is low, but a production app should return 404 for both.
- Last-write-wins can silently overwrite a concurrent editor's changes (see above).
- The dashboard isn't paginated.

## Testing strategy

- **Unit:** `getAccess` and the capability helpers (`tests/access.test.ts`).
- **API-level:** the real route handlers with a mocked Prisma client and session (`tests/api-permissions.test.ts`). These cover permissions (401/403/404), validation (400) and all the sharing error cases.
- **Import:** Markdown, text and a real `.docx` file, plus every rejection path (`tests/import.test.ts`).
- **End-to-end:** `scripts/smoke.ts` runs 26 checks over HTTP against a running server and real Postgres (local or production).
- **Browser checks:** I drove headless Chrome to type into the editor, confirm autosave persisted across a reload, and confirm that the viewer sees a non-editable document under "Shared with me".
