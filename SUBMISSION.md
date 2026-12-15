# Submission: Docs Lite

- **Live app:** https://ajaia-assessment-five-navy.vercel.app
- **Source:** https://github.com/mzton/ajaia-assessment
- **Video walkthrough:** see `VIDEO_URL.txt`
- **Login:** mock login. Pick **Alice**, **Bob** or **Carol** on the login screen (`alice@example.com`, `bob@example.com`, `carol@example.com`). No passwords.

## Included files

| File | What it is |
| --- | --- |
| `README.md` | Setup, environment variables, run, test, deploy, seeded accounts |
| `ARCHITECTURE.md` | Priorities, data model, permission model, API, autosave, **conflict policy (last write wins)**, deliberate cuts |
| `AI_WORKFLOW.md` | How AI was used, with concrete cases where its output was rejected or fixed |
| `AI_LOG.md` | Step-by-step AI log (asked / kept / changed) |
| `SUBMISSION.md` | This file |
| `VIDEO_URL.txt` | Link to the walkthrough video |
| `src/`, `prisma/`, `tests/`, `scripts/`, `samples/` | Source, schema + migrations + seed, Vitest suites, E2E smoke test, sample import files |

## What works end to end

- **Documents:** create, rename (inline title), delete. Dashboard is split into **My documents** and **Shared with me**.
- **Rich-text editor:** bold, italic, underline, H1/H2, bulleted and numbered lists. Stored as Tiptap JSON, so formatting survives a refresh.
- **Autosave** ~1 s after typing stops, with a *Unsaved changes → Saving… → Saved* indicator, retry on failure, and flush-on-leave.
- **Sharing:** the owner shares by email as **viewer** or **editor**, sees who has access, and can revoke. Errors cover user not found, sharing with yourself, already shared and invalid email.
- **Role-based permissions (stretch):** viewers get a read-only editor. The **server** enforces every rule (403), not just the UI.
- **File import:** `.txt`, `.md`, `.docx` (≤ 2 MB) become a new formatted document. Unsupported or oversized files get a clear error.
- **Validation and errors:** Zod on every input, proper 400/401/403/404/409/413/415 responses, and toasts in the UI.
- **Tests:** 26 Vitest tests (unit `getAccess`, API-level 403 / viewer-can't-write, sharing errors, import including a real `.docx`) plus a 26-check HTTP smoke test that also passes against production.

## What's incomplete or cut (deliberately)

Real-time co-editing, real authentication, comments, version history, folders/search/pagination, images/tables in documents, changing a share's role in place (revoke + re-share instead), and export. The reasons are in ARCHITECTURE.md → *Deliberate cuts*. The mock session cookie is forgeable by design, because auth is mocked.

## With 2–4 more hours

1. **Optimistic concurrency** (about 30 min): send `updatedAt` with each save and return 409 if someone else saved first, so the user is told instead of their changes being silently overwritten.
2. **Real auth** (about 1 h): Auth.js with email magic links, replacing the cookie stub. `getAccess` and the routes stay unchanged.
3. **Version history** (about 1 h): snapshot content on save (throttled) and a "restore this version" view.
4. **Change a share's role in place, and transfer ownership** (about 20 min).
5. **Real-time presence / co-editing** with Yjs + Hocuspocus on a small separate server (more than 2 h; the natural next big step).
