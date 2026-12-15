import "dotenv/config";
import { defineConfig } from "prisma/config";
import { directDatabaseUrl } from "./src/lib/database-url";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // CLI (migrations) prefers Neon's direct connection; the app itself uses the
    // pooled URL at runtime. Vercel's Neon integration sets both.
    url: directDatabaseUrl(),
  },
});
