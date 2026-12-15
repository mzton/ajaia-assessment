import { describe, expect, it } from "vitest";
import { canManage, canRead, canWrite, getAccess } from "@/lib/access";

const alice = { id: "alice" };
const bob = { id: "bob" };
const carol = { id: "carol" };

const doc = {
  ownerId: "alice",
  shares: [{ userId: "bob", role: "viewer" as const }, { userId: "carol", role: "editor" as const }],
};

describe("getAccess", () => {
  it("gives the owner owner access", () => {
    expect(getAccess(alice, doc)).toBe("owner");
  });

  it("maps shares to their role", () => {
    expect(getAccess(bob, doc)).toBe("viewer");
    expect(getAccess(carol, doc)).toBe("editor");
  });

  it("denies users the document was not shared with", () => {
    expect(getAccess({ id: "mallory" }, doc)).toBe("none");
  });

  it("denies anonymous users and missing documents", () => {
    expect(getAccess(null, doc)).toBe("none");
    expect(getAccess(undefined, doc)).toBe("none");
    expect(getAccess(alice, null)).toBe("none");
  });

  it("treats ownership as stronger than a (stray) share row for the owner", () => {
    expect(getAccess(alice, { ownerId: "alice", shares: [{ userId: "alice", role: "viewer" }] })).toBe("owner");
  });
});

describe("capability helpers", () => {
  it.each([
    ["owner", true, true, true],
    ["editor", true, true, false],
    ["viewer", true, false, false],
    ["none", false, false, false],
  ] as const)("%s → read=%s write=%s manage=%s", (access, read, write, manage) => {
    expect(canRead(access)).toBe(read);
    expect(canWrite(access)).toBe(write);
    expect(canManage(access)).toBe(manage);
  });
});
