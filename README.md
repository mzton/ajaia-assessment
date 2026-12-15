# Docs Lite

A small collaborative document editor: create and edit rich-text documents, share them with other users as **viewer** or **editor**, and import `.txt`, `.md` or `.docx` files.

- **Live app:** https://ajaia-assessment-five-navy.vercel.app
- **Stack:** Next.js 16 (App Router, TypeScript) · Tiptap 3 · Postgres (Neon) · Prisma 7 · Zod · Vitest · Tailwind

> **Authentication is mocked.** The login screen lets you pick one of three seeded users; there are no passwords. The session is a cookie holding the user's id. This is a deliberate scope cut (see [ARCHITECTURE.md](ARCHITECTURE.md)).

## Seeded accounts

| Name         | Email               |
| ------------ | ------------------- |
| Alice Anders | `alice@example.com` |
| Bob Brooks   | `bob@example.com`   |
| Carol Chen   | `carol@example.com` |

Alice owns a "Welcome to Docs Lite" document. To try sharing: as Alice, open a document → **Share** → `bob@example.com` → pick a role. Then **Switch user** → Bob → the document appears under **Shared with me**. Use two different browsers (or a private window) to be signed in as both users at once.

## Run locally

Requires Node.js 20.9+.

```bash
npm install                 # also runs `prisma generate`
cp .env.example .env        # then set DATABASE_URL (see below)
npm run db:setup            # apply migrations + seed users (idempotent)
npm run dev                 # http://localhost:3000
```

**Database options for `DATABASE_URL`:**

- **Neon** (what production uses): create a free project at neon.tech and paste its connection string.
- **No account, no Docker:** `npx prisma dev -n docslite --detach` starts a local Postgres and prints a `postgres://…` URL. Use that.

### Environment variables

| Variable                | Required | Purpose                                                                                       |
| ----------------------- | -------- | --------------------------------------------------------------------------------------------- |
| `DATABASE_URL`          | yes      | Postgres connection string used by the app (Neon **pooled** URL in production).               |
| `DATABASE_URL_UNPOOLED` | no       | Direct connection for Prisma migrations. Set automatically by Vercel's Neon integration.        |

## Tests

```bash
npm test                                         # Vitest: unit + API-level + import tests
npx tsx scripts/smoke.ts http://localhost:3000   # end-to-end smoke test against a running server
```

- `tests/access.test.ts`: the permission function `getAccess()` for owner, editor, viewer, a stranger and an anonymous user.
- `tests/api-permissions.test.ts`: calls the real route handlers (with a mocked DB) to prove a user the document isn't shared with gets **403** on read/write/delete, a **viewer can read but not write**, an editor can write but not delete, and sharing reports "user not found", "can't share with yourself" and "already shared".
- `tests/import.test.ts`: Markdown, text and a real `.docx` convert to Tiptap JSON; unsupported types (415), files over 2 MB (413) and corrupt `.docx` files (400) are rejected; scripts and images are dropped.
- `scripts/smoke.ts`: 26 HTTP checks over the whole flow (create → save → share → permissions → import → revoke → delete) against a real server and database. It cleans up after itself, so it's safe to run against production.

Sample import files are in [`samples/`](samples).

## Deploy (Vercel + Neon)

1. Push to GitHub and import the repo in Vercel.
2. In the Vercel project: **Storage → Marketplace → Neon → Create** (free plan, no card). This sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. Deploy. The `vercel-build` script runs `prisma migrate deploy` and the (idempotent) seed before `next build`, so no manual database steps are needed.

## Project layout

```
prisma/schema.prisma          data model (User, Document, DocumentShare)
prisma/seed.ts                seeded users + welcome doc
src/lib/access.ts             getAccess(user, doc) → owner | editor | viewer | none  ← all permission logic
src/lib/documents.ts          loadDocument(): fetch + enforce access (404/403); dashboard queries
src/lib/import.ts             .txt/.md/.docx → HTML → Tiptap JSON
src/lib/validation.ts         Zod schemas for every request body
src/lib/http.ts               error → JSON response mapping (400/401/403/404/409/413/415)
src/app/api/…                 REST route handlers
src/app/(login|docs|page)     pages; src/components/ holds the editor, toolbar, share dialog, dashboard
tests/                        Vitest suites
scripts/smoke.ts              end-to-end HTTP smoke test
```
