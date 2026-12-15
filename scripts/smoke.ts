/* eslint-disable @typescript-eslint/no-explicit-any -- inspects untyped JSON from HTTP responses */
/**
 * End-to-end smoke test against a RUNNING server (local or the live deployment).
 *   npx tsx scripts/smoke.ts http://localhost:3000
 *   npx tsx scripts/smoke.ts https://your-app.vercel.app
 * Uses the mock login's user ids (read from /login), exercises create / save /
 * share / permissions / import / revoke / delete, and cleans up after itself.
 */
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
let fails = 0;
const check = (name: string, ok: boolean, extra = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !extra ? "" : `  (${extra})`}`);
};

type Res = { status: number; body: any };
async function call(uid: string | null, path: string, init: RequestInit = {}): Promise<Res> {
  const headers = new Headers(init.headers);
  if (uid) headers.set("cookie", `docs_uid=${uid}`);
  const res = await fetch(base + path, { ...init, headers, redirect: "manual" });
  const text = await res.text();
  try {
    return { status: res.status, body: JSON.parse(text) };
  } catch {
    return { status: res.status, body: text };
  }
}
const json = (method: string, data: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(data),
});

async function main() {
  const login = await call(null, "/login");
  check("login page renders", login.status === 200, String(login.status));
  // Users are listed sorted by email: alice, bob, carol.
  const ids = [...String(login.body).matchAll(/name="userId" value="([^"]+)"/g)].map((m) => m[1]);
  if (ids.length < 3) throw new Error(`Expected 3 seeded users on /login, found ${ids.length}. Did you seed?`);
  const [alice, bob, carol] = ids;

  const home = await call(null, "/");
  check("dashboard redirects when logged out", [302, 303, 307].includes(home.status), String(home.status));
  check("API returns 401 when logged out", (await call(null, "/api/documents")).status === 401);

  const created = await call(alice, "/api/documents", json("POST", { title: "Smoke test doc" }));
  check("alice creates a document", created.status === 201, JSON.stringify(created.body));
  const id = created.body.id;

  const content = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Hello" }] },
      { type: "paragraph", content: [{ type: "text", marks: [{ type: "bold" }], text: "bold" }] },
    ],
  };
  check("alice saves content + title", (await call(alice, `/api/documents/${id}`, json("PATCH", { content, title: "Renamed" }))).status === 200);
  const reread = await call(alice, `/api/documents/${id}`);
  // Postgres jsonb reorders object keys, so compare canonically.
  const canon = (v: unknown): string =>
    Array.isArray(v)
      ? `[${v.map(canon).join(",")}]`
      : v && typeof v === "object"
        ? `{${Object.keys(v).sort().map((k) => `${k}:${canon((v as any)[k])}`).join(",")}}`
        : JSON.stringify(v);
  check("formatting and title persist", reread.body.title === "Renamed" && canon(reread.body.content) === canon(content));

  check("bob can't read an unshared doc (403)", (await call(bob, `/api/documents/${id}`)).status === 403);
  const share = (email: string, role: string) => call(alice, `/api/documents/${id}/shares`, json("POST", { email, role }));
  check("share with unknown user → 404", (await share("zed@example.com", "viewer")).status === 404);
  check("share with yourself → 400", (await share("alice@example.com", "viewer")).status === 400);
  check("share with invalid email → 400", (await share("nope", "viewer")).status === 400);
  check("share with bob as viewer → 201", (await share("bob@example.com", "viewer")).status === 201);
  check("share with bob again → 409", (await share("bob@example.com", "editor")).status === 409);
  check("share with carol as editor → 201", (await share("carol@example.com", "editor")).status === 201);

  const bobList = await call(bob, "/api/documents");
  check("bob sees it under Shared with me", bobList.body.shared?.some((d: any) => d.id === id && d.role === "viewer"));
  check("bob (viewer) can read", (await call(bob, `/api/documents/${id}`)).status === 200);
  check("bob (viewer) can't write (403)", (await call(bob, `/api/documents/${id}`, json("PATCH", { title: "x" }))).status === 403);
  check("carol (editor) can write", (await call(carol, `/api/documents/${id}`, json("PATCH", { title: "Carol edit" }))).status === 200);
  check("carol (editor) can't delete (403)", (await call(carol, `/api/documents/${id}`, { method: "DELETE" })).status === 403);
  check("carol (editor) can't re-share (403)", (await call(carol, `/api/documents/${id}/shares`, json("POST", { email: "bob@example.com", role: "editor" }))).status === 403);
  check("document page renders for bob", (await call(bob, `/docs/${id}`)).status === 200);

  const fd = new FormData();
  fd.append("file", new Blob(["# Imported\n\n- a\n- **b**\n"], { type: "text/markdown" }), "meeting-notes.md");
  const imp = await call(alice, "/api/import", { method: "POST", body: fd });
  check("import a .md file", imp.status === 201 && imp.body.title === "meeting-notes", JSON.stringify(imp.body));
  const fd2 = new FormData();
  fd2.append("file", new Blob(["x"]), "evil.exe");
  check("import rejects .exe (415)", (await call(alice, "/api/import", { method: "POST", body: fd2 })).status === 415);

  check("alice revokes bob", (await call(alice, `/api/documents/${id}/shares/${bob}`, { method: "DELETE" })).status === 204);
  check("bob loses access (403)", (await call(bob, `/api/documents/${id}`)).status === 403);
  check("alice deletes the doc", (await call(alice, `/api/documents/${id}`, { method: "DELETE" })).status === 204);
  check("deleted doc → 404", (await call(alice, `/api/documents/${id}`)).status === 404);
  if (imp.body?.id) await call(alice, `/api/documents/${imp.body.id}`, { method: "DELETE" });

  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
