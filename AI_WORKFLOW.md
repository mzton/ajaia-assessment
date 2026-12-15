# AI workflow

## How I used AI

I wrote the plan myself: scope, the 4-hour timeline, the stack, the data model, the "one `getAccess` function" rule and the list of cuts. I then used **Claude Code (Claude Opus 5.5)** as a pair programmer to carry it out: scaffolding, writing the route handlers, editor and tests, and running the build, tests and an end-to-end smoke test after each step. The raw step-by-step record is in [AI_LOG.md](AI_LOG.md).

I kept the AI on a short leash in three ways:

1. **Check before trusting.** The stack is newer than most training data (Next 16, Prisma 7, Tiptap 3), so new APIs were checked against the docs bundled in `node_modules` or a throwaway script before they were used.
2. **Every claim gets evidence.** "Works" meant a passing type check, lint, `next build`, Vitest suite, HTTP smoke test (26 checks) and a headless-browser check of the real UI, not "the code looks right".
3. **Correct, don't accept.** Defaults and suggestions were overridden whenever they didn't fit the constraints.

## Cases where AI output was rejected or fixed

**1. A framework default that would have broken the build.** The Next.js 16 template enables `cacheComponents`. Under that mode, reading `cookies()` outside a `<Suspense>` boundary is a build error, and every page here reads the session cookie. Instead of wrapping every page in Suspense boundaries, we turned the flag off and used classic per-request rendering. It's simpler, has fewer moving parts, and the trade-off is documented in ARCHITECTURE.md.

**2. A pre-release dependency.** `npm i prisma` resolved to `8.0.0-rc.43` because the `latest` tag pointed at a release candidate. Shipping a reviewed project on an RC major is a bad idea, so it was pinned to stable 7.10.1. Prisma 7's own changes then had to be handled by hand: `migrate dev` no longer runs `generate` (added to `postinstall`/`build`), and `init` named the config `prisma7.config.ts`.

**3. A real bug found by refusing to trust a "passing" story.** The first real `.docx` import failed. The quick conclusion would have been "the importer is broken". The actual cause was the *test file*: .NET's `ZipFile` writes backslash paths, which Word-format readers reject. After rebuilding the sample correctly, the import succeeded but showed a **real** bug: underlined text arrived without underline, because mammoth ignores underline unless you map it. Fixed with `styleMap: ["u => u"]`, and a regression test now imports a real `.docx` and checks bold, italic and underline.

**4. Fixing the test instead of the code when the test was wrong.** The smoke test reported "formatting didn't persist". The data had persisted; Postgres `jsonb` just stores object keys in its own order, so comparing `JSON.stringify` strings was the wrong test. The comparison was made key-order-independent, and the app code was left alone.

**5. Lint as a guardrail.** The React Compiler lint rule rejected the first autosave implementation (a `useCallback` that scheduled itself). It was restructured so timers call the latest `flush` through a ref, which also keeps the "one save in flight" guarantee easy to follow.

## What AI was good and bad at here

- **Good:** fast, consistent boilerplate (route handlers, Zod schemas, Tailwind UI), thorough test cases for every error path, and patiently running the build/test/smoke loop after each change.
- **Needed supervision:** anything version-sensitive (framework defaults, npm dist-tags, Prisma 7 changes) and conclusions drawn from a single failing check. In both cases the fix was to read the source of truth or isolate the cause before changing code.
