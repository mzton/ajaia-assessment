# AI log

One line per time AI helped: what was asked → what was kept → what was changed or rejected.
Tool: Claude Code (Claude Opus 5.5) running in VS Code, given my written 4-hour plan.

| # | Asked | Kept | Changed / rejected |
| - | ----- | ---- | ------------------ |
| 1 | Scaffold Next.js + TS + Tailwind | `create-next-app` output | **Rejected** the template's `cacheComponents: true`: after reading the bundled Next 16 docs, cookie reads outside `<Suspense>` would be a build error and every page reads the session. Turned it off. |
| 2 | Install Prisma | Prisma 7.10.1 + `@prisma/adapter-pg` | **Rejected** npm's `latest` tag, which resolved to `8.0.0-rc.43` (a release candidate). Pinned stable 7.10.1. Also bumped `@types/node` because Vitest 5 has a peer conflict with the template's `^20`. |
| 3 | `prisma init` | schema + config | **Fixed**: it wrote `prisma7.config.ts` (renamed to `prisma.config.ts`), and in Prisma 7 `migrate dev` no longer runs `generate`, so I added `prisma generate` to `postinstall` and `build`. |
| 4 | Local DB without Docker | `npx prisma dev` (local Postgres) | Used for dev and tests until Neon was connected. |
| 5 | Data model + `getAccess` | Schema with composite PK on shares; pure `getAccess` in its own file | Ownership is a column, not a share row, so the owner can't be "un-shared". |
| 6 | Check whether Tiptap HTML→JSON can run on the server | `@tiptap/html/server` `generateJSON` | Verified with a throwaway script before relying on it. It also strips images and tables, which made it the sanitiser for imports. |
| 7 | API routes + Zod + error mapping | `handle()` wrapper, `loadDocument(need)` | — |
| 8 | Editor + autosave | Debounced 1 s single-flight autosave | **Fixed** an ESLint (React Compiler) error: `flush` referenced itself inside `useCallback`. Refactored to schedule via a ref. |
| 9 | API-level tests | Real route handlers + mocked Prisma/session | — |
| 10 | E2E smoke script | `scripts/smoke.ts` | **Fixed the test, not the app**: one check failed because Postgres `jsonb` reorders object keys. Switched to a key-order-independent comparison. |
| 11 | Visual check via headless Chrome screenshots | Layout | **Changed** the seed: the welcome doc repeated its title as an H1. |
| 12 | Test `.docx` import with a real file | — | A handmade `.docx` was rejected. The cause was the *sample*, not the app (.NET `ZipFile` writes backslash paths), so I rebuilt it with JSZip. That then exposed a **real bug**: mammoth drops underline by default. Added `styleMap: ["u => u"]` and a regression test. |
| 13 | Neon migrations | `DATABASE_URL_UNPOOLED` for the Prisma CLI | Migrations use the direct connection; the app uses the pooled one. |
| 14 | Docs | README / ARCHITECTURE / this log | Reviewed and edited by me. |
