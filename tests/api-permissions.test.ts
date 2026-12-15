/**
 * API-level tests: call the real route handlers with a mocked database and a
 * mocked session, and check that permissions are enforced on the server.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  document: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
  user: { findUnique: vi.fn() },
  documentShare: { create: vi.fn(), findMany: vi.fn() },
}));
const session = vi.hoisted(() => ({ current: null as null | { id: string; email: string; name: string } }));

vi.mock("@/lib/db", () => ({ prisma: db }));
vi.mock("@/lib/session", async () => {
  const { HttpError } = await import("@/lib/http");
  return {
    requireUser: async () => {
      if (!session.current) throw new HttpError(401, "You are not signed in");
      return session.current;
    },
  };
});

import { DELETE, GET, PATCH } from "@/app/api/documents/[id]/route";
import { POST as SHARE } from "@/app/api/documents/[id]/shares/route";

const users = {
  alice: { id: "u-alice", email: "alice@example.com", name: "Alice" },
  bob: { id: "u-bob", email: "bob@example.com", name: "Bob" },
  carol: { id: "u-carol", email: "carol@example.com", name: "Carol" },
};

const storedDoc = {
  id: "doc-1",
  title: "Plan",
  content: { type: "doc", content: [] },
  ownerId: users.alice.id,
  owner: users.alice,
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  shares: [{ userId: users.bob.id, role: "viewer" }],
};

const ctx = { params: Promise.resolve({ id: "doc-1" }) };
const patchReq = (body: unknown) =>
  new Request("http://test/api/documents/doc-1", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  db.document.findUnique.mockResolvedValue(storedDoc);
  db.document.update.mockImplementation(async ({ data }) => ({
    id: "doc-1",
    title: data.title ?? storedDoc.title,
    updatedAt: new Date(),
  }));
  db.documentShare.findMany.mockResolvedValue([]);
});

describe("document permissions over the API", () => {
  it("returns 401 when nobody is signed in", async () => {
    session.current = null;
    const res = await GET(new Request("http://test"), ctx);
    expect(res.status).toBe(401);
  });

  it("returns 403 to a user the document was not shared with: read, write and delete", async () => {
    session.current = users.carol;
    expect((await GET(new Request("http://test"), ctx)).status).toBe(403);
    expect((await PATCH(patchReq({ title: "hacked" }), ctx)).status).toBe(403);
    expect((await DELETE(new Request("http://test"), ctx)).status).toBe(403);
    expect(db.document.update).not.toHaveBeenCalled();
    expect(db.document.delete).not.toHaveBeenCalled();
  });

  it("lets a viewer read but not write", async () => {
    session.current = users.bob;

    const read = await GET(new Request("http://test"), ctx);
    expect(read.status).toBe(200);
    expect(await read.json()).toMatchObject({ id: "doc-1", title: "Plan", access: "viewer" });

    const write = await PATCH(patchReq({ title: "Viewer edit" }), ctx);
    expect(write.status).toBe(403);
    expect((await write.json()).error).toMatch(/view-only/);
    expect(db.document.update).not.toHaveBeenCalled();
  });

  it("lets an editor write but not delete", async () => {
    db.document.findUnique.mockResolvedValue({
      ...storedDoc,
      shares: [{ userId: users.bob.id, role: "editor" }],
    });
    session.current = users.bob;
    expect((await PATCH(patchReq({ title: "Edited" }), ctx)).status).toBe(200);
    expect((await DELETE(new Request("http://test"), ctx)).status).toBe(403);
  });

  it("returns 404 for a document that doesn't exist", async () => {
    db.document.findUnique.mockResolvedValue(null);
    session.current = users.alice;
    expect((await GET(new Request("http://test"), ctx)).status).toBe(404);
  });

  it("rejects invalid content with 400", async () => {
    session.current = users.alice;
    const res = await PATCH(patchReq({ content: { type: "not-a-doc" } }), ctx);
    expect(res.status).toBe(400);
    expect(db.document.update).not.toHaveBeenCalled();
  });
});

describe("sharing over the API", () => {
  const shareReq = (body: unknown) =>
    new Request("http://test/api/documents/doc-1/shares", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  it("only the owner can share", async () => {
    session.current = users.bob;
    expect((await SHARE(shareReq({ email: "carol@example.com", role: "viewer" }), ctx)).status).toBe(403);
  });

  it("reports unknown users, self-shares and duplicate shares", async () => {
    session.current = users.alice;

    db.user.findUnique.mockResolvedValueOnce(null);
    const unknown = await SHARE(shareReq({ email: "nobody@example.com", role: "viewer" }), ctx);
    expect(unknown.status).toBe(404);

    db.user.findUnique.mockResolvedValueOnce({ id: users.alice.id });
    const self = await SHARE(shareReq({ email: "alice@example.com", role: "viewer" }), ctx);
    expect(self.status).toBe(400);

    db.user.findUnique.mockResolvedValueOnce({ id: users.bob.id });
    const dup = await SHARE(shareReq({ email: "bob@example.com", role: "editor" }), ctx);
    expect(dup.status).toBe(409);

    expect(db.documentShare.create).not.toHaveBeenCalled();
  });

  it("creates a share for a valid, new user", async () => {
    session.current = users.alice;
    db.user.findUnique.mockResolvedValueOnce({ id: users.carol.id });
    const res = await SHARE(shareReq({ email: " Carol@Example.com ", role: "editor" }), ctx);
    expect(res.status).toBe(201);
    expect(db.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { email: "carol@example.com" } }));
    expect(db.documentShare.create).toHaveBeenCalledWith({
      data: { documentId: "doc-1", userId: users.carol.id, role: "editor" },
    });
  });
});
