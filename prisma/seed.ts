import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { pooledDatabaseUrl } from "../src/lib/database-url";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: pooledDatabaseUrl()! }),
});

const USERS = [
  { email: "alice@example.com", name: "Alice Anders" },
  { email: "bob@example.com", name: "Bob Brooks" },
  { email: "carol@example.com", name: "Carol Chen" },
];

const welcome = {
  type: "doc",
  content: [
    {
      type: "paragraph",
      content: [
        { type: "text", text: "This is a " },
        { type: "text", marks: [{ type: "bold" }], text: "seeded" },
        { type: "text", text: " document. Formatting like " },
        { type: "text", marks: [{ type: "italic" }], text: "italic" },
        { type: "text", text: " and " },
        { type: "text", marks: [{ type: "underline" }], text: "underline" },
        { type: "text", text: " is stored as Tiptap JSON, so it survives a refresh." },
      ],
    },
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Try it" }] },
    {
      type: "bulletList",
      content: ["Edit this text and watch the Saved indicator", "Click Share and invite bob@example.com", "Switch user and open Shared with me"].map(
        (text) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text }] }] }),
      ),
    },
  ],
};

async function main() {
  // Idempotent: safe to run more than once (e.g. against production).
  for (const u of USERS) {
    await prisma.user.upsert({ where: { email: u.email }, update: { name: u.name }, create: u });
  }
  const alice = await prisma.user.findUniqueOrThrow({ where: { email: "alice@example.com" } });
  const existing = await prisma.document.count({ where: { ownerId: alice.id } });
  if (existing === 0) {
    await prisma.document.create({
      data: { title: "Welcome to Docs Lite", content: welcome, ownerId: alice.id },
    });
  }
  console.log(`Seeded ${USERS.length} users${existing === 0 ? " and a welcome document" : ""}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
