// Runs first in `vercel-build`: fails fast with a readable message when no
// database URL is configured. Prints variable NAMES only, never values.
const names = ["DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL", "DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING"];
const found = Object.keys(process.env).filter((k) => process.env[k] && names.some((n) => k === n || k.endsWith(`_${n}`)));
const related = Object.keys(process.env).filter((k) => /DATABASE|POSTGRES|^PG|NEON/i.test(k));

if (found.length) {
  console.log(`Database URL found in: ${found.join(", ")}`);
} else {
  console.error(
    [
      "",
      "No database connection string is configured for this build.",
      "Fix: Vercel project → Storage → connect a Neon database to this project (Production ticked),",
      "     or Settings → Environment Variables → add DATABASE_URL (Production), then Redeploy.",
      `Database-related variables visible to this build: ${related.length ? related.join(", ") : "(none)"}`,
      "",
    ].join("\n"),
  );
  process.exit(1);
}
