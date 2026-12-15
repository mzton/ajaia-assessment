/**
 * Finds the Postgres connection string under any of the names that Vercel's
 * Neon / Postgres integrations use, with or without a custom prefix
 * (e.g. DATABASE_URL, POSTGRES_PRISMA_URL, STORAGE_DATABASE_URL).
 * Shared by the app, prisma.config.ts and the seed script.
 */
const POOLED = ["DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL"];
const DIRECT = ["DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING"];

function find(names: string[], env: NodeJS.ProcessEnv): string | undefined {
  for (const n of names) if (env[n]) return env[n];
  for (const n of names) {
    const key = Object.keys(env).find((k) => k.endsWith(`_${n}`) && env[k]);
    if (key) return env[key];
  }
  return undefined;
}

/** Pooled URL for the running app. */
export function pooledDatabaseUrl(env = process.env) {
  return find(POOLED, env) ?? find(DIRECT, env);
}

/** Direct URL for migrations (falls back to the pooled one). */
export function directDatabaseUrl(env = process.env) {
  return find(DIRECT, env) ?? find(POOLED, env);
}
